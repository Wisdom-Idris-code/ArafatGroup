import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { effectivePriceCents } from '../lib/catalogue.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { hashToken } from '../lib/tokens.js';
import {
  acquireCartLockInTx,
  assertLinePurchasable,
  cartLockKey,
  getLineSnapshotInTx,
} from './internal/lines.js';

export type CartOwner = {
  customerId?: string | null;
  guestToken?: string | null;
};

export type CartItemView = {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSlug: string;
  productType: 'SIMPLE' | 'VARIANT';
  variantName: string | null;
  sku: string;
  imagePublicId: string | null;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  available: boolean;
  availability: string;
};

export type CartView = {
  id: string | null;
  items: CartItemView[];
  itemCount: number;
  subtotalCents: number;
  currency: 'USD';
};

export const EMPTY_CART: CartView = {
  id: null,
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  currency: 'USD',
};

export type AddCartItemInput = {
  productId: string;
  variantId?: string | null;
  quantity: number;
};

const MAX_LINE_QUANTITY = 100;

type OwnerWithHash = {
  customerId: string | null;
  guestTokenHash: string | null;
};

const cartInclude = {
  items: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          type: true,
          status: true,
          deletedAt: true,
          priceCents: true,
          salePriceCents: true,
          sku: true,
          inventoryQuantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
          availabilityMode: true,
          category: { select: { isActive: true, deletedAt: true } },
          images: {
            where: { variantId: null },
            select: { cloudinaryPublicId: true, sortOrder: true, isPrimary: true },
          },
        },
      },
      variant: {
        select: {
          id: true,
          productId: true,
          sku: true,
          name: true,
          priceCents: true,
          salePriceCents: true,
          inventoryQuantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
          availabilityMode: true,
          isActive: true,
          deletedAt: true,
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

type CartRow = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

function normalizeOwner(owner: CartOwner): OwnerWithHash {
  if (owner.customerId) {
    return { customerId: owner.customerId, guestTokenHash: null };
  }
  return {
    customerId: null,
    guestTokenHash: owner.guestToken ? hashToken(owner.guestToken) : null,
  };
}

function availabilityFromStock(
  inventoryQuantity: number,
  reservedQuantity: number,
  availabilityMode: 'AUTO' | 'PREORDER' | 'DISCONTINUED',
): string {
  if (availabilityMode === 'DISCONTINUED') return 'DISCONTINUED';
  if (availabilityMode === 'PREORDER') return 'PREORDER';
  const available = Math.max(0, inventoryQuantity - reservedQuantity);
  return available > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK';
}

function mapCart(cart: CartRow | null): CartView {
  if (!cart) return EMPTY_CART;

  let subtotalCents = 0;
  let itemCount = 0;
  const items: CartItemView[] = cart.items.map((item) => {
    const product = item.product;
    const variant = item.variant;
    const productAvailable =
      product.status === 'PUBLISHED' &&
      product.deletedAt === null &&
      product.category.isActive &&
      product.category.deletedAt === null;

    let valid = productAvailable;
    let unitPriceCents = 0;
    let availability = 'OUT_OF_STOCK';
    let sku = product.sku ?? '';
    let variantName: string | null = null;

    if (product.type === 'SIMPLE') {
      if (item.variantId !== null) valid = false;
      if (product.priceCents == null) valid = false;
      unitPriceCents =
        product.priceCents == null
          ? 0
          : effectivePriceCents(product.priceCents, product.salePriceCents);
      availability = availabilityFromStock(
        product.inventoryQuantity ?? 0,
        product.reservedQuantity ?? 0,
        product.availabilityMode,
      );
    } else if (!variant || variant.productId !== product.id || !variant.isActive || variant.deletedAt) {
      valid = false;
    } else {
      unitPriceCents = effectivePriceCents(variant.priceCents, variant.salePriceCents);
      availability = availabilityFromStock(
        variant.inventoryQuantity,
        variant.reservedQuantity,
        variant.availabilityMode,
      );
      sku = variant.sku;
      variantName = variant.name;
    }

    if (availability === 'DISCONTINUED') valid = false;
    const inStock = availability === 'IN_STOCK' || availability === 'PREORDER';
    if (!inStock && availability !== 'LOW_STOCK') valid = false;
    const available = valid && (inStock || availability === 'LOW_STOCK');
    const lineTotalCents = unitPriceCents * item.quantity;
    itemCount += item.quantity;
    if (available) subtotalCents += lineTotalCents;

    const sortedImages = [...product.images].sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder,
    );

    return {
      id: item.id,
      productId: product.id,
      variantId: item.variantId,
      productName: product.name,
      productSlug: product.slug,
      productType: product.type,
      variantName,
      sku,
      imagePublicId: sortedImages[0]?.cloudinaryPublicId ?? null,
      quantity: item.quantity,
      unitPriceCents,
      lineTotalCents,
      available,
      availability,
    };
  });

  return { id: cart.id, items, itemCount, subtotalCents, currency: 'USD' };
}

/**
 * Persistent cart service for guests and customers.
 * Prices are always calculated from the catalogue. Adding to a cart never
 * writes inventory movements or reserves stock.
 */
export class CartService {
  constructor(private readonly prisma: PrismaClient) {}

  async getCart(owner: CartOwner): Promise<CartView> {
    const key = normalizeOwner(owner);
    if (!key.customerId && !key.guestTokenHash) return EMPTY_CART;
    const cart = await this.prisma.cart.findUnique({
      where: key.customerId
        ? { customerId: key.customerId }
        : { guestTokenHash: key.guestTokenHash as string },
      include: cartInclude,
    });
    return mapCart(cart);
  }

  async addItem(owner: CartOwner, input: AddCartItemInput): Promise<CartView> {
    const key = normalizeOwner(owner);
    assertOwner(key);
    const variantId = input.variantId ?? null;

    return this.prisma.$transaction(async (tx) => {
      await acquireCartLockInTx(tx, cartLockKey(key));
      const cart = await ensureCartInTx(tx, key);
      const snapshot = await getLineSnapshotInTx(tx, input.productId, variantId);
      assertLinePurchasable(snapshot, input.quantity);

      const existing = cart.items.find(
        (item) => item.productId === input.productId && item.variantId === variantId,
      );
      const nextQuantity = (existing?.quantity ?? 0) + input.quantity;
      if (nextQuantity > MAX_LINE_QUANTITY) {
        throw new ConflictError('Cart line quantity limit exceeded.');
      }
      assertLinePurchasable(snapshot, nextQuantity);

      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: nextQuantity },
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            productId: input.productId,
            variantId,
            quantity: input.quantity,
          },
        });
      }
      await tx.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      return mapCart(await loadCartByIdInTx(tx, cart.id));
    });
  }

  async updateItem(owner: CartOwner, itemId: string, quantity: number): Promise<CartView> {
    const key = normalizeOwner(owner);
    assertOwner(key);

    return this.prisma.$transaction(async (tx) => {
      await acquireCartLockInTx(tx, cartLockKey(key));
      const cart = await findOwnedCartInTx(tx, key);
      if (!cart) throw new NotFoundError('Cart item not found.');
      const item = cart.items.find((entry) => entry.id === itemId);
      if (!item) throw new NotFoundError('Cart item not found.');

      const snapshot = await getLineSnapshotInTx(tx, item.productId, item.variantId);
      assertLinePurchasable(snapshot, quantity);
      await tx.cartItem.update({ where: { id: itemId }, data: { quantity } });
      await tx.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      return mapCart(await loadCartByIdInTx(tx, cart.id));
    });
  }

  async removeItem(owner: CartOwner, itemId: string): Promise<CartView> {
    const key = normalizeOwner(owner);
    assertOwner(key);

    return this.prisma.$transaction(async (tx) => {
      await acquireCartLockInTx(tx, cartLockKey(key));
      const cart = await findOwnedCartInTx(tx, key);
      if (!cart) throw new NotFoundError('Cart item not found.');
      const item = cart.items.find((entry) => entry.id === itemId);
      if (!item) throw new NotFoundError('Cart item not found.');

      await tx.cartItem.delete({ where: { id: itemId } });
      await tx.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      return mapCart(await loadCartByIdInTx(tx, cart.id));
    });
  }

  async clearCart(owner: CartOwner): Promise<CartView> {
    const key = normalizeOwner(owner);
    if (!key.customerId && !key.guestTokenHash) return EMPTY_CART;

    return this.prisma.$transaction(async (tx) => {
      await acquireCartLockInTx(tx, cartLockKey(key));
      const cart = await findOwnedCartInTx(tx, key);
      if (!cart) return EMPTY_CART;
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      return mapCart(await loadCartByIdInTx(tx, cart.id));
    });
  }

  /**
   * Merges a guest cart into a customer cart after login or registration.
   * Duplicate product/variant lines are combined into one line. Lines that are
   * no longer purchasable are dropped. Quantities are clamped to available stock.
   */
  async mergeGuestCart(guestToken: string, customerId: string): Promise<CartView> {
    const guestTokenHash = hashToken(guestToken);
    return this.prisma.$transaction(async (tx) => {
      const guestCartRow = await tx.cart.findUnique({
        where: { guestTokenHash },
        include: cartInclude,
      });
      if (!guestCartRow) {
        const customerCart = await tx.cart.findUnique({
          where: { customerId },
          include: cartInclude,
        });
        return mapCart(customerCart);
      }

      const keys = [
        `cart:guest:${guestTokenHash}`,
        `cart:customer:${customerId}`,
      ].sort();
      for (const lockKey of keys) {
        await acquireCartLockInTx(tx, lockKey);
      }

      const refreshedGuest = await tx.cart.findUnique({
        where: { guestTokenHash },
        include: cartInclude,
      });
      if (!refreshedGuest) {
        const customerCart = await tx.cart.findUnique({
          where: { customerId },
          include: cartInclude,
        });
        return mapCart(customerCart);
      }

      const customerCart = await tx.cart.upsert({
        where: { customerId },
        create: { customerId },
        update: {},
        include: cartInclude,
      });

      for (const guestItem of refreshedGuest.items) {
        const snapshot = await getLineSnapshotInTx(
          tx,
          guestItem.productId,
          guestItem.variantId,
        );
        if (!snapshot.isValid) continue;

        const existing = customerCart.items.find(
          (item) =>
            item.productId === guestItem.productId &&
            item.variantId === guestItem.variantId,
        );
        let mergedQuantity = (existing?.quantity ?? 0) + guestItem.quantity;
        if (snapshot.availabilityMode !== 'PREORDER') {
          mergedQuantity = Math.min(mergedQuantity, snapshot.availableQuantity);
        }
        mergedQuantity = Math.min(mergedQuantity, MAX_LINE_QUANTITY);
        if (mergedQuantity <= 0) continue;

        if (existing) {
          await tx.cartItem.update({
            where: { id: existing.id },
            data: { quantity: mergedQuantity },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: customerCart.id,
              productId: guestItem.productId,
              variantId: guestItem.variantId,
              quantity: mergedQuantity,
            },
          });
        }
      }

      await tx.cart.delete({ where: { id: refreshedGuest.id } });
      return mapCart(await loadCartByIdInTx(tx, customerCart.id));
    });
  }
}

function assertOwner(key: OwnerWithHash): void {
  if (!key.customerId && !key.guestTokenHash) {
    throw new NotFoundError('Cart not found.');
  }
}

async function ensureCartInTx(
  tx: Prisma.TransactionClient,
  key: OwnerWithHash,
): Promise<CartRow> {
  if (key.customerId) {
    return tx.cart.upsert({
      where: { customerId: key.customerId },
      create: { customerId: key.customerId },
      update: {},
      include: cartInclude,
    });
  }
  return tx.cart.upsert({
    where: { guestTokenHash: key.guestTokenHash as string },
    create: { guestTokenHash: key.guestTokenHash as string },
    update: {},
    include: cartInclude,
  });
}

async function findOwnedCartInTx(
  tx: Prisma.TransactionClient,
  key: OwnerWithHash,
): Promise<CartRow | null> {
  return tx.cart.findUnique({
    where: key.customerId
      ? { customerId: key.customerId }
      : { guestTokenHash: key.guestTokenHash as string },
    include: cartInclude,
  });
}

async function loadCartByIdInTx(
  tx: Prisma.TransactionClient,
  cartId: string,
): Promise<CartRow | null> {
  return tx.cart.findUnique({ where: { id: cartId }, include: cartInclude });
}
