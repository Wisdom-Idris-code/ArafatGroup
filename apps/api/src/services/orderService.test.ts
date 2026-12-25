import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import {
  ALLOWED_ORDER_TRANSITIONS,
  OrderService,
} from './orderService.js';
import { UnprocessableError } from '../lib/errors.js';

test('order status lifecycle allows only defined transitions', () => {
  assert.deepEqual(ALLOWED_ORDER_TRANSITIONS.PENDING, ['CONFIRMED', 'CANCELLED']);
  assert.deepEqual(ALLOWED_ORDER_TRANSITIONS.CONFIRMED, ['PROCESSING', 'CANCELLED']);
  assert.deepEqual(ALLOWED_ORDER_TRANSITIONS.PROCESSING, ['SHIPPED', 'CANCELLED']);
  assert.deepEqual(ALLOWED_ORDER_TRANSITIONS.SHIPPED, ['DELIVERED']);
  assert.deepEqual(ALLOWED_ORDER_TRANSITIONS.DELIVERED, []);
  assert.deepEqual(ALLOWED_ORDER_TRANSITIONS.CANCELLED, []);
});

function createOrderFake(initialStatus: 'PENDING' | 'DELIVERED') {
  const histories: any[] = [];
  let order: any = {
    id: 'order-1',
    orderNumber: 'AG-1',
    status: initialStatus,
    paymentStatus: 'UNPAID',
    cancelledAt: null,
    items: [
      {
        id: 'item-1',
        productId: 'prod-1',
        variantId: null,
        stockDeducted: true,
        quantity: 2,
        productName: 'Chair',
        variantName: null,
        sku: 'CH-1',
        productSlug: 'chair',
        imagePublicId: null,
        unitPriceCents: 60000,
        lineTotalCents: 120000,
      },
    ],
    statusHistory: histories,
    customer: null,
    contactEmail: 'buyer@example.com',
    contactPhone: null,
    shippingAddress: {},
    billingAddress: null,
    currency: 'USD',
    subtotalCents: 120000,
    shippingCents: 0,
    totalCents: 120000,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const updates: any[] = [];
  const db = {
    order: {
      findUnique: async () => order,
      update: async ({ data }: any) => {
        updates.push(data);
        order = { ...order, ...data };
        return order;
      },
    },
    orderStatusHistory: {
      create: async ({ data }: any) => {
        histories.push({ id: `h${histories.length + 1}`, createdAt: new Date(), ...data });
        return histories[histories.length - 1];
      },
    },
    product: {
      update: async () => ({}),
    },
    productVariant: {
      update: async () => ({}),
    },
    inventoryMovement: {
      create: async () => ({}),
    },
    $queryRaw: async () => [],
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };
  return {
    prisma: db as unknown as PrismaClient,
    histories,
    updates,
    getOrder: () => order,
  };
}

test('admin status update records an auditable history row and keeps payment status UNPAID', async () => {
  const fake = createOrderFake('PENDING');
  const service = new OrderService(fake.prisma);
  const updated = await service.updateOrderStatus('order-1', 'CONFIRMED', {
    adminEmail: 'admin@example.com',
    note: 'Confirmed by phone',
  });
  assert.equal(updated.status, 'CONFIRMED');
  assert.equal(updated.paymentStatus, 'UNPAID');
  assert.equal(fake.histories.length, 1);
  assert.equal(fake.histories[0]?.fromStatus, 'PENDING');
  assert.equal(fake.histories[0]?.toStatus, 'CONFIRMED');
  assert.equal(fake.histories[0]?.createdBy, 'admin@example.com');
});

test('admin status update rejects transitions outside the lifecycle', async () => {
  const fake = createOrderFake('PENDING');
  const service = new OrderService(fake.prisma);
  await assert.rejects(
    service.updateOrderStatus('order-1', 'SHIPPED', { adminEmail: 'admin@example.com' }),
    (error: unknown) =>
      error instanceof UnprocessableError &&
      error.message === 'Cannot change order status from PENDING to SHIPPED.',
  );
  assert.equal(fake.histories.length, 0);
});

test('delivered orders cannot change status again and same-status updates are rejected', async () => {
  const deliveredFake = createOrderFake('DELIVERED');
  await assert.rejects(
    new OrderService(deliveredFake.prisma).updateOrderStatus('order-1', 'CANCELLED', {
      adminEmail: 'admin@example.com',
    }),
    UnprocessableError,
  );
  const pendingFake = createOrderFake('PENDING');
  await assert.rejects(
    new OrderService(pendingFake.prisma).updateOrderStatus('order-1', 'PENDING', {
      adminEmail: 'admin@example.com',
    }),
    UnprocessableError,
  );
});
