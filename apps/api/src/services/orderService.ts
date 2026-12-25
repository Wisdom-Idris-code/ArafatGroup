import crypto from 'node:crypto';
import type { OrderStatus, PaymentStatus, Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { hashToken } from '../lib/tokens.js';
import {
  orderInclude,
  toOrderView,
  type OrderView,
} from '../mappers/order.js';
import {
  acquireCartLockInTx,
  assertLinePurchasable,
  cartLockKey,
  getLineSnapshotInTx,
} from './internal/lines.js';

export type AddressInput = {
  line1: string;
  line2?: string | undefined;
  city: string;
  region?: string | undefined;
  postalCode?: string | undefined;
  country: string;
};

export type CreateOrderInput = {
  contactEmail: string;
  contactPhone?: string | undefined;
  shippingAddress: AddressInput;
  billingAddress?: AddressInput | undefined;
  notes?: string | undefined;
};

export type CreateOrderOwner = {
  customerId?: string | null;
  guestToken?: string | null;
};

export type CreateOrderResult = {
  order: OrderView;
  created: boolean;
};

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export type AdminOrderListQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function generateOrderNumber(): string {
  const now = new Date();
  const datePart = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, '0'),
    String(now.getUTCDate()).padStart(2, '0'),
  ].join('');
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `AG-${datePart}-${randomPart}`;
}

/**
 * Checkout and order management.
 * Order creation owns one transaction: it revalidates lines, recalculates all
 * prices on the server, deducts stock with SALE movements, stores snapshots and
 * clears the cart. Payment stays UNPAID until a verified provider webhook is
 * added in a later phase.
 */
export class OrderService {
  constructor(private readonly prisma: PrismaClient) {}

  async createOrder(
    owner: CreateOrderOwner,
    input: CreateOrderInput,
    idempotencyKey: string,
  ): Promise<CreateOrderResult> {
    const contactEmail = input.contactEmail.trim().toLowerCase();

    const existing = await this.prisma.order.findUnique({
      where: { idempotencyKey },
      include: orderInclude,
    });
    if (existing) {
      assertIdempotentOwner(existing, owner, contactEmail);
      return { order: toOrderView(existing), created: false };
    }

    const customerId = owner.customerId ?? null;
    const guestTokenHash = !customerId && owner.guestToken ? hashToken(owner.guestToken) : null;

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (!customerId && !guestTokenHash) {
          throw new UnprocessableError('Cart is empty.');
        }
        const lockKey = cartLockKey({ customerId, guestTokenHash });
        await acquireCartLockInTx(tx, lockKey);

        // Re-check the idempotency key after the cart lock. A concurrent request
        // with the same key may have committed its order while this one waited.
        const existingInTx = await tx.order.findUnique({
          where: { idempotencyKey },
          include: orderInclude,
        });
        if (existingInTx) {
          assertIdempotentOwner(existingInTx, owner, contactEmail);
          return { order: toOrderView(existingInTx), created: false };
        }

        const cart = await tx.cart.findFirst({
          where: customerId ? { customerId } : { guestTokenHash },
          include: {
            items: {
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            },
          },
        });
        if (!cart || cart.items.length === 0) {
          throw new UnprocessableError('Cart is empty.');
        }

        const lines = [];
        for (const item of cart.items) {
          const snapshot = await getLineSnapshotInTx(tx, item.productId, item.variantId);
          assertLinePurchasable(snapshot, item.quantity);
          lines.push({ item, snapshot });
        }

        let subtotalCents = 0;
        const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];

        for (const { item, snapshot } of lines) {
          const lineTotalCents = snapshot.unitPriceCents * item.quantity;
          subtotalCents += lineTotalCents;

          let stockDeducted = false;
          if (snapshot.availabilityMode !== 'PREORDER') {
            const updatedRows =
              snapshot.productType === 'SIMPLE'
                ? await tx.$executeRaw`
                    UPDATE "Product"
                    SET "inventoryQuantity" = "inventoryQuantity" - ${item.quantity}, "updatedAt" = NOW()
                    WHERE "id" = ${snapshot.productId}
                      AND "type" = 'SIMPLE'
                      AND "inventoryQuantity" - "reservedQuantity" >= ${item.quantity}
                  `
                : await tx.$executeRaw`
                    UPDATE "ProductVariant"
                    SET "inventoryQuantity" = "inventoryQuantity" - ${item.quantity}, "updatedAt" = NOW()
                    WHERE "id" = ${snapshot.variantId as string}
                      AND "inventoryQuantity" - "reservedQuantity" >= ${item.quantity}
                  `;
            if (updatedRows === 0) {
              throw new ConflictError('Not enough stock available.');
            }
            await tx.inventoryMovement.create({
              data: {
                productId: snapshot.productType === 'SIMPLE' ? snapshot.productId : null,
                variantId: snapshot.productType === 'VARIANT' ? snapshot.variantId : null,
                targetType: snapshot.productType,
                bucket: 'ON_HAND',
                delta: -item.quantity,
                reason: 'SALE',
                note: 'Order checkout',
              },
            });
            stockDeducted = true;
          }

          orderItems.push({
            productId: snapshot.productId,
            variantId: snapshot.variantId,
            productSlug: snapshot.productSlug,
            productName: snapshot.productName,
            variantName: snapshot.variantName,
            sku: snapshot.sku,
            imagePublicId: snapshot.imagePublicId,
            stockDeducted,
            unitPriceCents: snapshot.unitPriceCents,
            quantity: item.quantity,
            lineTotalCents,
          });
        }

        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            customerId,
            contactEmail,
            contactPhone: input.contactPhone?.trim() || null,
            shippingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
            billingAddress: input.billingAddress
              ? (input.billingAddress as unknown as Prisma.InputJsonValue)
              : undefined,
            status: 'PENDING',
            paymentStatus: 'UNPAID',
            currency: 'USD',
            subtotalCents,
            shippingCents: 0,
            totalCents: subtotalCents,
            idempotencyKey,
            notes: input.notes?.trim() || null,
            items: { create: orderItems },
            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: 'PENDING',
                fromPaymentStatus: null,
                toPaymentStatus: 'UNPAID',
                note: 'Order created by checkout.',
                createdBy: customerId ? 'customer' : 'guest',
              },
            },
          },
          include: orderInclude,
        });

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });

        return { order: toOrderView(order), created: true };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const raced = await this.prisma.order.findUnique({
          where: { idempotencyKey },
          include: orderInclude,
        });
        if (raced) {
          assertIdempotentOwner(raced, owner, contactEmail);
          return { order: toOrderView(raced), created: false };
        }
      }
      throw error;
    }
  }

  async listAdminOrders(query: AdminOrderListQuery): Promise<{
    items: OrderView[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Prisma.OrderWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.paymentStatus) where.paymentStatus = query.paymentStatus;
    if (query.q) {
      where.OR = [
        { orderNumber: { contains: query.q, mode: 'insensitive' } },
        { contactEmail: { contains: query.q, mode: 'insensitive' } },
        { customer: { email: { contains: query.q, mode: 'insensitive' } } },
      ];
    }

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items: orders.map(toOrderView), total, page, limit };
  }

  async getAdminOrder(orderId: string): Promise<OrderView> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
    if (!order) throw new NotFoundError('Order not found.');
    return toOrderView(order);
  }

  async updateOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
    options: { adminEmail: string; note?: string },
  ): Promise<OrderView> {
    return this.prisma.$transaction(async (tx) => {
      // Lock the order row so two concurrent status changes cannot both read
      // the old status and cancel (and restock) the same order twice.
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new NotFoundError('Order not found.');
      if (order.status === nextStatus) {
        throw new UnprocessableError('Order is already in this status.');
      }
      const allowed = ALLOWED_ORDER_TRANSITIONS[order.status];
      if (!allowed.includes(nextStatus)) {
        throw new UnprocessableError(
          `Cannot change order status from ${order.status} to ${nextStatus}.`,
        );
      }

      if (nextStatus === 'CANCELLED') {
        for (const item of order.items) {
          if (!item.stockDeducted) continue;
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { inventoryQuantity: { increment: item.quantity } },
            });
            await tx.inventoryMovement.create({
              data: {
                productId: null,
                variantId: item.variantId,
                targetType: 'VARIANT',
                bucket: 'ON_HAND',
                delta: item.quantity,
                reason: 'RESTOCK',
                note: `Order ${order.orderNumber} cancelled`,
              },
            });
          } else {
            await tx.product.update({
              where: { id: item.productId },
              data: { inventoryQuantity: { increment: item.quantity } },
            });
            await tx.inventoryMovement.create({
              data: {
                productId: item.productId,
                variantId: null,
                targetType: 'SIMPLE',
                bucket: 'ON_HAND',
                delta: item.quantity,
                reason: 'RESTOCK',
                note: `Order ${order.orderNumber} cancelled`,
              },
            });
          }
        }
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
          ...(nextStatus === 'CANCELLED' ? { cancelledAt: new Date() } : {}),
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: nextStatus,
          fromPaymentStatus: order.paymentStatus,
          toPaymentStatus: order.paymentStatus,
          note: options.note?.trim() || null,
          createdBy: options.adminEmail,
        },
      });

      const updated = await tx.order.findUnique({
        where: { id: order.id },
        include: orderInclude,
      });
      if (!updated) throw new NotFoundError('Order not found.');
      return toOrderView(updated);
    });
  }
}

function assertIdempotentOwner(
  order: { customerId: string | null; contactEmail: string },
  owner: CreateOrderOwner,
  contactEmail: string,
): void {
  const sameOwner = owner.customerId
    ? order.customerId === owner.customerId
    : order.customerId === null && order.contactEmail === contactEmail;
  if (!sameOwner) {
    throw new ConflictError('Idempotency key is already used.');
  }
}
