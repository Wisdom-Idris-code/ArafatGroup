import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import {
  addCartItemSchema,
  cartItemParamsSchema,
  updateCartItemSchema,
} from '../validation/cart.js';
import { createCartController } from '../controllers/cartController.js';
import type { CartService } from '../services/cartService.js';

/** Cart routes. Mounted under /api/v1/cart. */
export function createCartRouter(service: CartService): Router {
  const router = Router();
  const controller = createCartController(service);

  router.get('/', controller.get);
  router.post('/items', validate({ body: addCartItemSchema }), controller.addItem);
  router.patch(
    '/items/:itemId',
    validate({ params: cartItemParamsSchema, body: updateCartItemSchema }),
    controller.updateItem,
  );
  router.delete(
    '/items/:itemId',
    validate({ params: cartItemParamsSchema }),
    controller.removeItem,
  );
  router.delete('/', controller.clear);

  return router;
}
