import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { idSchema } from '../../validation/common.js';
import { createProductImageSchema, createVariantImageSchema, updateProductImageSchema } from '../../validation/productImage.js';
import { ProductImageService } from '../../services/productImageService.js';
import { createImageController } from '../../controllers/admin/imageController.js';

export function createImageRouter(service: ProductImageService): Router {
  const router = Router();
  const controller = createImageController(service);

  router.get(
    '/products/:productId/images',
    validate({ params: z.object({ productId: idSchema }) }),
    controller.listByProduct,
  );
  router.post(
    '/products/:productId/images',
    validate({ params: z.object({ productId: idSchema }), body: createProductImageSchema }),
    controller.addProduct,
  );
  router.post(
    '/products/:productId/variants/:variantId/images',
    validate({ params: z.object({ productId: idSchema, variantId: idSchema }), body: createVariantImageSchema }),
    controller.addVariant,
  );
  router.patch(
    '/images/:imageId',
    validate({ params: z.object({ imageId: idSchema }), body: updateProductImageSchema }),
    controller.update,
  );
  router.delete(
    '/images/:imageId',
    validate({ params: z.object({ imageId: idSchema }) }),
    controller.remove,
  );

  return router;
}
