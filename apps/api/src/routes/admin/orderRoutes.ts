import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  adminOrderListQuerySchema,
  orderIdParamsSchema,
  updateOrderStatusSchema,
} from '../../validation/order.js';
import { createAdminOrderController } from '../../controllers/orderController.js';
import type { OrderService } from '../../services/orderService.js';

/** Admin order management routes. Mounted under /api/v1/admin/orders. */
export function createAdminOrderRouter(service: OrderService): Router {
  const router = Router();
  const controller = createAdminOrderController(service);

  router.get('/', validate({ query: adminOrderListQuerySchema }), controller.list);
  router.get('/:id', validate({ params: orderIdParamsSchema }), controller.get);
  router.patch(
    '/:id/status',
    validate({ params: orderIdParamsSchema, body: updateOrderStatusSchema }),
    controller.updateStatus,
  );

  return router;
}
