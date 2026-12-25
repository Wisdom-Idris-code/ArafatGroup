import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { UnauthorizedError, UnprocessableError } from '../lib/errors.js';
import { hashToken } from '../lib/tokens.js';

// End-to-end commerce integration tests. They run only when TEST_DATABASE_URL
// points to a disposable PostgreSQL database. They never use live database
// URLs. InventoryMovement and SkuRegistry rows are immutable by database
// trigger, so test catalogue rows stay behind with a unique prefix.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = !testDatabaseUrl
  ? 'TEST_DATABASE_URL is not set. No disposable test database available.'
  : false;

let sharedClient: PrismaClient | undefined;

after(async () => {
  if (sharedClient) await sharedClient.$disconnect();
});

function prefix(): string {
  return `it-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function setup() {
  process.env.NODE_ENV = 'test';
  const { getPrismaClient } = await import('../lib/prisma.js');
  const { CartService } = await import('./cartService.js');
  const { CustomerAuthService } = await import('./customerAuthService.js');
  const { OrderService } = await import('./orderService.js');
  const client = getPrismaClient();
  sharedClient = client;
  return {
    client,
    cart: new CartService(client),
    customers: new CustomerAuthService(client, 1),
    orders: new OrderService(client),
  };
}

async function createCategory(client: PrismaClient, p: string) {
  return client.category.create({
    data: { name: `IT ${p}`, slug: `${p}-cat` },
    select: { id: true },
  });
}

async function createSimpleProduct(
  client: PrismaClient,
  p: string,
  categoryId: string,
  suffix: string,
  options: { status?: 'DRAFT' | 'PUBLISHED'; priceCents?: number; stock?: number } = {},
) {
  const sku = `${p}-${suffix}-SKU`;
  await client.skuRegistry.create({ data: { sku, ownerType: 'PRODUCT' } });
  return client.product.create({
    data: {
      name: `IT chair ${p} ${suffix}`,
      slug: `${p}-${suffix}`,
      type: 'SIMPLE',
      sku,
      skuOwnerType: 'PRODUCT',
      priceCents: options.priceCents ?? 60000,
      inventoryQuantity: options.stock ?? 5,
      reservedQuantity: 0,
      lowStockThreshold: 0,
      status: options.status ?? 'PUBLISHED',
      categoryId,
    },
    select: { id: true },
  });
}

async function createVariantProduct(
  client: PrismaClient,
  p: string,
  categoryId: string,
) {
  const product = await client.product.create({
    data: {
      name: `IT variant chair ${p}`,
      slug: `${p}-variant`,
      type: 'VARIANT',
      status: 'PUBLISHED',
      categoryId,
    },
    select: { id: true },
  });
  const sku = `${p}-VAR-SKU`;
  await client.skuRegistry.create({ data: { sku, ownerType: 'VARIANT' } });
  const variant = await client.productVariant.create({
    data: {
      productId: product.id,
      sku,
      skuOwnerType: 'VARIANT',
      name: 'Walnut',
      priceCents: 65000,
      inventoryQuantity: 4,
      reservedQuantity: 0,
      lowStockThreshold: 0,
      optionSignature: `${p}-finish=walnut`,
    },
    select: { id: true },
  });
  return { product, variant };
}

const shippingAddress = {
  line1: '1 Test Road',
  city: 'Lagos',
  country: 'Nigeria',
};

async function cleanup(
  client: PrismaClient,
  p: string,
  emails: string[],
  guestTokens: string[],
): Promise<void> {
  await client.order.deleteMany({ where: { idempotencyKey: { startsWith: p } } });
  if (guestTokens.length > 0) {
    await client.cart.deleteMany({
      where: { guestTokenHash: { in: guestTokens.map((token) => hashToken(token)) } },
    });
  }
  await client.customer.deleteMany({ where: { email: { in: emails } } });
}

test(
  'guest cart lifecycle, validation, customer merge and cart isolation hold on the disposable database',
  { skip },
  async () => {
    const { client, cart, customers } = await setup();
    const p = prefix();
    const guestToken = `${p}-guest`;
    const emails = [`${p}@example.com`, `other-${p}@example.com`];

    try {
      const category = await createCategory(client, p);
      const product = await createSimpleProduct(client, p, category.id, 'chair');
      const draft = await createSimpleProduct(client, p, category.id, 'draft', {
        status: 'DRAFT',
      });
      const otherVariant = await createVariantProduct(client, p, category.id);

      // 1. Guest adds a product.
      const added = await cart.addItem({ guestToken }, { productId: product.id, quantity: 1 });
      assert.equal(added.itemCount, 1);
      assert.equal(added.subtotalCents, 60000);
      const itemId = added.items[0]!.id;

      // 2. Guest refresh (new request with the same guest cookie) keeps the cart.
      const refreshed = await cart.getCart({ guestToken });
      assert.equal(refreshed.itemCount, 1);
      assert.equal(refreshed.items[0]?.id, itemId);

      // 3. Guest updates quantity.
      const updated = await cart.updateItem({ guestToken }, itemId, 2);
      assert.equal(updated.items[0]?.quantity, 2);
      assert.equal(updated.subtotalCents, 120000);

      // 4. Guest removes the item.
      const removed = await cart.removeItem({ guestToken }, itemId);
      assert.equal(removed.itemCount, 0);
      assert.equal(removed.items.length, 0);

      // 10. Unpublished products are rejected.
      await assert.rejects(
        cart.addItem({ guestToken }, { productId: draft.id, quantity: 1 }),
        UnprocessableError,
      );

      // 11. Invalid variants are rejected: missing id and a variant of another product.
      await assert.rejects(
        cart.addItem({ guestToken }, { productId: product.id, variantId: 'missing-variant', quantity: 1 }),
        UnprocessableError,
      );
      await assert.rejects(
        cart.addItem(
          { guestToken },
          { productId: product.id, variantId: otherVariant.variant.id, quantity: 1 },
        ),
        UnprocessableError,
      );

      // 12. Insufficient stock is rejected on add and on quantity change.
      await assert.rejects(
        cart.addItem({ guestToken }, { productId: product.id, quantity: 10 }),
        UnprocessableError,
      );
      const beforeMerge = await cart.addItem({ guestToken }, { productId: product.id, quantity: 5 });
      await assert.rejects(
        cart.updateItem({ guestToken }, beforeMerge.items[0]!.id, 10),
        UnprocessableError,
      );

      // 5. Guest registers. Duplicate email and wrong password are rejected.
      const email = `${p}@example.com`;
      const registered = await customers.register({ email, password: 'correct-horse-battery' });
      await assert.rejects(
        customers.register({ email, password: 'correct-horse-battery' }),
        /Unable to create/,
      );
      await assert.rejects(customers.login(email, 'wrong-password'), UnauthorizedError);

      // Customer already has one unit of the same product before the merge.
      await cart.addItem({ customerId: registered.customer.id }, { productId: product.id, quantity: 1 });

      // 6. Guest cart merges into the customer account, combines lines and clamps to stock.
      const merged = await cart.mergeGuestCart(guestToken, registered.customer.id);
      assert.equal(merged.items.length, 1);
      assert.equal(merged.items[0]?.quantity, 5);
      assert.equal((await cart.getCart({ guestToken })).itemCount, 0);

      // 7. Customer logs out and logs back in.
      await customers.logout(registered.token);
      assert.equal(await customers.verifySession(registered.token), null);
      const loggedIn = await customers.login(email, 'correct-horse-battery');
      assert.ok(await customers.verifySession(loggedIn.token));

      // 8. Customer cart persists after re-login.
      const persisted = await cart.getCart({ customerId: registered.customer.id });
      assert.equal(persisted.items.length, 1);
      assert.equal(persisted.items[0]?.quantity, 5);

      // 9. Another customer cannot read or mutate this customer's cart or items.
      const other = await customers.register({
        email: `other-${p}@example.com`,
        password: 'correct-horse-battery',
      });
      assert.equal((await cart.getCart({ customerId: other.customer.id })).itemCount, 0);
      const mergedItemId = merged.items[0]!.id;
      await assert.rejects(
        cart.updateItem({ customerId: other.customer.id }, mergedItemId, 1),
        /Cart item not found/,
      );
      await assert.rejects(
        cart.removeItem({ customerId: other.customer.id }, mergedItemId),
        /Cart item not found/,
      );
      assert.equal(
        (await cart.getCart({ customerId: registered.customer.id })).itemCount,
        5,
      );

      // Cart ownership constraints and partial unique indexes are enforced by PostgreSQL.
      await assert.rejects(
        client.cart.create({
          data: { customerId: registered.customer.id, guestTokenHash: `${p}-both-owner` },
        }),
      );
      await assert.rejects(client.cart.create({ data: {} }));
      const ownCart = await client.cart.findUnique({
        where: { customerId: registered.customer.id },
        select: { id: true },
      });
      assert.ok(ownCart);
      await assert.rejects(
        client.cartItem.create({
          data: { cartId: ownCart.id, productId: product.id, variantId: null, quantity: 1 },
        }),
      );
      const variantLine = {
        cartId: ownCart.id,
        productId: otherVariant.product.id,
        variantId: otherVariant.variant.id,
        quantity: 1,
      };
      await client.cartItem.create({ data: variantLine });
      await assert.rejects(client.cartItem.create({ data: variantLine }));
      await assert.rejects(
        client.cartItem.create({
          data: { cartId: ownCart.id, productId: 'missing-product', variantId: null, quantity: 1 },
        }),
      );
      await assert.rejects(
        client.cartItem.create({
          data: { cartId: ownCart.id, productId: draft.id, variantId: null, quantity: 0 },
        }),
      );
      await assert.rejects(
        client.customer.create({
          data: { email: `Upper-${p}@Example.com`, passwordHash: 'x' },
        }),
      );
    } finally {
      await cleanup(client, p, emails, [guestToken]);
    }
  },
);

test(
  'checkout recalculates prices, records one SALE movement, replays idempotent requests and rolls back failed orders',
  { skip },
  async () => {
    const { client, cart, customers, orders } = await setup();
    const p = prefix();
    const email = `${p}@example.com`;
    const emails = [email];

    try {
      const category = await createCategory(client, p);
      const product = await createSimpleProduct(client, p, category.id, 'checkout');
      const customer = await customers.register({ email, password: 'correct-horse-battery' });
      const customerId = customer.customer.id;

      await cart.addItem({ customerId }, { productId: product.id, quantity: 2 });

      // 13. Checkout recalculates prices on the server after a catalogue price change.
      await client.product.update({ where: { id: product.id }, data: { priceCents: 75000 } });
      const idempotencyKey = `${p}-idem`;
      const first = await orders.createOrder(
        { customerId },
        { contactEmail: email, shippingAddress },
        idempotencyKey,
      );
      assert.equal(first.created, true);
      assert.equal(first.order.subtotalCents, 150000);
      assert.equal(first.order.totalCents, 150000);
      assert.equal(first.order.status, 'PENDING');
      assert.equal(first.order.paymentStatus, 'UNPAID');
      assert.equal(first.order.currency, 'USD');
      assert.equal(first.order.items[0]?.unitPriceCents, 75000);
      assert.equal(first.order.items[0]?.lineTotalCents, 150000);
      assert.equal(first.order.items[0]?.stockDeducted, true);

      // 14. Repeated checkout with the same key returns the original order and no duplicate.
      const replay = await orders.createOrder(
        { customerId },
        { contactEmail: email, shippingAddress },
        idempotencyKey,
      );
      assert.equal(replay.created, false);
      assert.equal(replay.order.id, first.order.id);
      assert.equal(await client.order.count({ where: { idempotencyKey } }), 1);

      // 15. Inventory movements are recorded correctly and stock is debited once.
      const stock = await client.product.findUnique({
        where: { id: product.id },
        select: { inventoryQuantity: true },
      });
      assert.equal(stock?.inventoryQuantity, 3);
      const movements = await client.inventoryMovement.findMany({
        where: { productId: product.id },
        orderBy: { createdAt: 'asc' },
      });
      assert.equal(movements.length, 1);
      assert.equal(movements[0]?.reason, 'SALE');
      assert.equal(movements[0]?.targetType, 'SIMPLE');
      assert.equal(movements[0]?.bucket, 'ON_HAND');
      assert.equal(movements[0]?.delta, -2);
      assert.equal((await cart.getCart({ customerId })).itemCount, 0);

      // Concurrent duplicate checkout requests return one order and one stock deduction.
      const concurrentProduct = await createSimpleProduct(client, p, category.id, 'race');
      const racer = await customers.register({
        email: `racer-${p}@example.com`,
        password: 'correct-horse-battery',
      });
      emails.push(`racer-${p}@example.com`);
      await cart.addItem({ customerId: racer.customer.id }, { productId: concurrentProduct.id, quantity: 1 });
      const raceKey = `${p}-race`;
      const race = await Promise.allSettled([
        orders.createOrder({ customerId: racer.customer.id }, { contactEmail: racer.customer.email, shippingAddress }, raceKey),
        orders.createOrder({ customerId: racer.customer.id }, { contactEmail: racer.customer.email, shippingAddress }, raceKey),
      ]);
      const fulfilled = race.filter(
        (result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof orders.createOrder>>> =>
          result.status === 'fulfilled',
      );
      assert.equal(fulfilled.length, 2, 'both concurrent requests must resolve to the original order');
      assert.deepEqual(
        fulfilled.map((result) => result.value.created).sort(),
        [false, true],
      );
      assert.equal(fulfilled[0]?.value.order.id, fulfilled[1]?.value.order.id);
      assert.equal(await client.order.count({ where: { idempotencyKey: raceKey } }), 1);
      assert.equal(
        (await client.product.findUnique({ where: { id: concurrentProduct.id }, select: { inventoryQuantity: true } }))
          ?.inventoryQuantity,
        4,
      );
      assert.equal(
        await client.inventoryMovement.count({ where: { productId: concurrentProduct.id, reason: 'SALE' } }),
        1,
      );

      // Transaction rollback: a checkout fails on a later line and writes nothing.
      const lineA = await createSimpleProduct(client, p, category.id, 'rollback-a');
      const lineB = await createSimpleProduct(client, p, category.id, 'rollback-b');
      const rollbackCustomer = await customers.register({
        email: `rollback-${p}@example.com`,
        password: 'correct-horse-battery',
      });
      emails.push(`rollback-${p}@example.com`);
      await cart.addItem({ customerId: rollbackCustomer.customer.id }, { productId: lineA.id, quantity: 2 });
      await cart.addItem({ customerId: rollbackCustomer.customer.id }, { productId: lineB.id, quantity: 2 });
      await client.product.update({ where: { id: lineB.id }, data: { status: 'DRAFT' } });
      const rollbackKey = `${p}-rollback`;
      await assert.rejects(
        orders.createOrder(
          { customerId: rollbackCustomer.customer.id },
          { contactEmail: rollbackCustomer.customer.email, shippingAddress },
          rollbackKey,
        ),
        UnprocessableError,
      );
      assert.equal(await client.order.count({ where: { idempotencyKey: rollbackKey } }), 0);
      assert.equal(
        (await client.product.findUnique({ where: { id: lineA.id }, select: { inventoryQuantity: true } }))
          ?.inventoryQuantity,
        5,
      );
      assert.equal(
        (await client.product.findUnique({ where: { id: lineB.id }, select: { inventoryQuantity: true } }))
          ?.inventoryQuantity,
        5,
      );
      assert.equal(await client.inventoryMovement.count({ where: { productId: lineA.id } }), 0);
      assert.equal(await client.inventoryMovement.count({ where: { productId: lineB.id } }), 0);
      const cartAfterFailure = await cart.getCart({ customerId: rollbackCustomer.customer.id });
      assert.equal(cartAfterFailure.items.length, 2);
    } finally {
      await cleanup(client, p, emails, []);
    }
  },
);

test(
  'order status lifecycle rejects invalid transitions and cancellation restores stock once',
  { skip },
  async () => {
    const { client, cart, customers, orders } = await setup();
    const p = prefix();
    const email = `${p}@example.com`;
    const emails = [email];

    try {
      const category = await createCategory(client, p);
      const product = await createSimpleProduct(client, p, category.id, 'status');
      const customer = await customers.register({ email, password: 'correct-horse-battery' });
      const customerId = customer.customer.id;
      await cart.addItem({ customerId }, { productId: product.id, quantity: 2 });
      const { order } = await orders.createOrder(
        { customerId },
        { contactEmail: email, shippingAddress },
        `${p}-status`,
      );

      // 17. Invalid order status transitions are rejected.
      await assert.rejects(
        orders.updateOrderStatus(order.id, 'SHIPPED', { adminEmail: 'admin@example.com' }),
        UnprocessableError,
      );
      await assert.rejects(
        orders.updateOrderStatus(order.id, 'PROCESSING', { adminEmail: 'admin@example.com' }),
        UnprocessableError,
      );
      await assert.rejects(
        orders.updateOrderStatus(order.id, 'PENDING', { adminEmail: 'admin@example.com' }),
        UnprocessableError,
      );
      assert.equal((await orders.getAdminOrder(order.id)).paymentStatus, 'UNPAID');

      // 16. Cancellation restores stock, writes a RESTOCK movement and one history entry.
      const cancelled = await orders.updateOrderStatus(order.id, 'CANCELLED', {
        adminEmail: 'admin@example.com',
        note: 'Integration test cancel',
      });
      assert.equal(cancelled.status, 'CANCELLED');
      assert.equal(cancelled.paymentStatus, 'UNPAID');
      assert.ok(cancelled.cancelledAt instanceof Date);
      assert.equal(cancelled.statusHistory.length, 2);
      assert.equal(cancelled.statusHistory[1]?.fromStatus, 'PENDING');
      assert.equal(cancelled.statusHistory[1]?.toStatus, 'CANCELLED');
      assert.equal(cancelled.statusHistory[1]?.createdBy, 'admin@example.com');

      const stock = await client.product.findUnique({
        where: { id: product.id },
        select: { inventoryQuantity: true },
      });
      assert.equal(stock?.inventoryQuantity, 5);
      const sale = await client.inventoryMovement.findMany({
        where: { productId: product.id, reason: 'SALE' },
      });
      assert.equal(sale.length, 1);
      assert.equal(sale[0]?.delta, -2);
      const restock = await client.inventoryMovement.findMany({
        where: { productId: product.id, reason: 'RESTOCK' },
      });
      assert.equal(restock.length, 1);
      assert.equal(restock[0]?.delta, 2);
      assert.equal(restock[0]?.targetType, 'SIMPLE');

      // A second cancellation is rejected and cannot restock twice.
      await assert.rejects(
        orders.updateOrderStatus(order.id, 'CANCELLED', { adminEmail: 'admin@example.com' }),
        UnprocessableError,
      );
      assert.equal(
        (await client.product.findUnique({ where: { id: product.id }, select: { inventoryQuantity: true } }))
          ?.inventoryQuantity,
        5,
      );
      assert.equal(
        await client.inventoryMovement.count({ where: { productId: product.id, reason: 'RESTOCK' } }),
        1,
      );

      // Concurrent cancellations restock once and write one history row.
      const raceProduct = await createSimpleProduct(client, p, category.id, 'cancel-race');
      const racer = await customers.register({
        email: `cancel-${p}@example.com`,
        password: 'correct-horse-battery',
      });
      emails.push(`cancel-${p}@example.com`);
      await cart.addItem({ customerId: racer.customer.id }, { productId: raceProduct.id, quantity: 2 });
      const { order: raceOrder } = await orders.createOrder(
        { customerId: racer.customer.id },
        { contactEmail: racer.customer.email, shippingAddress },
        `${p}-cancel-race`,
      );
      const cancelRace = await Promise.allSettled([
        orders.updateOrderStatus(raceOrder.id, 'CANCELLED', { adminEmail: 'admin@example.com' }),
        orders.updateOrderStatus(raceOrder.id, 'CANCELLED', { adminEmail: 'admin@example.com' }),
      ]);
      assert.equal(cancelRace.filter((result) => result.status === 'fulfilled').length, 1);
      const rejected = cancelRace.filter((result) => result.status === 'rejected');
      assert.equal(rejected.length, 1);
      assert.ok(rejected[0]?.status === 'rejected' && rejected[0].reason instanceof UnprocessableError);
      assert.equal(
        (await client.product.findUnique({ where: { id: raceProduct.id }, select: { inventoryQuantity: true } }))
          ?.inventoryQuantity,
        5,
      );
      assert.equal(
        await client.inventoryMovement.count({ where: { productId: raceProduct.id, reason: 'RESTOCK' } }),
        1,
      );
      const history = await client.orderStatusHistory.findMany({
        where: { orderId: raceOrder.id, toStatus: 'CANCELLED' },
      });
      assert.equal(history.length, 1);

      // Valid forward lifecycle: PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED.
      const forwardProduct = await createSimpleProduct(client, p, category.id, 'forward');
      await cart.addItem({ customerId }, { productId: forwardProduct.id, quantity: 1 });
      const { order: forwardOrder } = await orders.createOrder(
        { customerId },
        { contactEmail: email, shippingAddress },
        `${p}-forward`,
      );
      for (const status of ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const) {
        const next = await orders.updateOrderStatus(forwardOrder.id, status, {
          adminEmail: 'admin@example.com',
        });
        assert.equal(next.status, status);
        assert.equal(next.paymentStatus, 'UNPAID');
      }
      await assert.rejects(
        orders.updateOrderStatus(forwardOrder.id, 'CANCELLED', { adminEmail: 'admin@example.com' }),
        UnprocessableError,
      );
    } finally {
      await cleanup(client, p, emails, []);
    }
  },
);
