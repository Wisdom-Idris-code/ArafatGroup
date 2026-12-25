import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { createOrderSchema } from '../validation/order.js';
import { createOrderController } from '../controllers/orderController.js';
import type { OrderService } from '../services/orderService.js';

/** Customer and guest checkout. Mounted under /api/v1/orders. */
export function createOrderRouter(service: OrderService): Router {
  const router = Router();
  const controller = createOrderController(service);
  router.post('/', validate({ body: createOrderSchema }), controller.create);
  return router;
}
