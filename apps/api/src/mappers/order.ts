import type { Prisma } from '../../generated/prisma/client.js';

export const orderInclude = {
  items: { orderBy: [{ id: 'asc' }] },
  statusHistory: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  customer: { select: { id: true, email: true, firstName: true, lastName: true } },
} satisfies Prisma.OrderInclude;

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export function toOrderView(order: OrderRow) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    customer: order.customer
      ? {
          id: order.customer.id,
          email: order.customer.email,
          firstName: order.customer.firstName,
          lastName: order.customer.lastName,
        }
      : null,
    contactEmail: order.contactEmail,
    contactPhone: order.contactPhone,
    shippingAddress: order.shippingAddress,
    billingAddress: order.billingAddress,
    status: order.status,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    notes: order.notes,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    cancelledAt: order.cancelledAt,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productSlug: item.productSlug,
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      imagePublicId: item.imagePublicId,
      stockDeducted: item.stockDeducted,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
      lineTotalCents: item.lineTotalCents,
    })),
    statusHistory: order.statusHistory.map((entry) => ({
      id: entry.id,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      fromPaymentStatus: entry.fromPaymentStatus,
      toPaymentStatus: entry.toPaymentStatus,
      note: entry.note,
      createdBy: entry.createdBy,
      createdAt: entry.createdAt,
    })),
  };
}

export type OrderView = ReturnType<typeof toOrderView>;
