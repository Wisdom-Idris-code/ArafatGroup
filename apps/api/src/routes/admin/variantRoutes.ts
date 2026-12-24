import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { z } from 'zod';
import { idSchema } from '../../validation/common.js';
import { createVariantSchema, updateVariantSchema } from '../../validation/productVariant.js';
import { ProductVariantService } from '../../services/productVariantService.js';
import { createVariantController } from '../../controllers/admin/variantController.js';

export function createVariantRouter(service: ProductVariantService): Router {
  const router = Router();
  const controller = createVariantController(service);

  router.get(
    '/products/:productId/variants',
    validate({ params: z.object({ productId: idSchema }) }),
    controller.listByProduct,
  );
  router.post(
    '/products/:productId/variants',
    validate({ params: z.object({ productId: idSchema }), body: createVariantSchema }),
    controller.create,
  );
  router.get('/variants/:id', validate({ params: z.object({ id: idSchema }) }), controller.get);
  router.patch('/variants/:id', validate({ params: z.object({ id: idSchema }), body: updateVariantSchema }), controller.update);
  router.delete('/variants/:id', validate({ params: z.object({ id: idSchema }) }), controller.softDelete);

  return router;
}
