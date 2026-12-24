import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { idSchema } from '../../validation/common.js';
import { stockAdjustmentSchema } from '../../validation/inventory.js';
import { InventoryService } from '../../services/inventoryService.js';
import { createInventoryController } from '../../controllers/admin/inventoryController.js';

export function createInventoryRouter(service: InventoryService): Router {
  const router = Router();
  const controller = createInventoryController(service);

  router.get('/low-stock', controller.lowStock);
  router.patch('/products/:id/inventory', validate({ params: z.object({ id: idSchema }), body: stockAdjustmentSchema }), controller.adjustProduct);
  router.patch('/inventory/:variantId', validate({ params: z.object({ variantId: idSchema }), body: stockAdjustmentSchema }), controller.adjustVariant);
  router.get('/products/:id/inventory-movements', validate({ params: z.object({ id: idSchema }) }), controller.productMovements);
  router.get('/inventory/:variantId/movements', validate({ params: z.object({ variantId: idSchema }) }), controller.variantMovements);

  return router;
}
