import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { idSchema } from '../../validation/common.js';
import {
  createCollectionSchema,
  updateCollectionSchema,
  replaceCollectionProductsSchema,
  updateCollectionProductOrderSchema,
} from '../../validation/collection.js';
import { CollectionService } from '../../services/collectionService.js';
import { createCollectionController } from '../../controllers/admin/collectionController.js';

export function createCollectionRouter(service: CollectionService): Router {
  const router = Router();
  const controller = createCollectionController(service);

  router.get('/', controller.list);
  router.get('/:id', validate({ params: z.object({ id: idSchema }) }), controller.get);
  router.post('/', validate({ body: createCollectionSchema }), controller.create);
  router.patch('/:id', validate({ params: z.object({ id: idSchema }), body: updateCollectionSchema }), controller.update);
  router.delete('/:id', validate({ params: z.object({ id: idSchema }) }), controller.softDelete);
  router.put('/:id/products', validate({ params: z.object({ id: idSchema }), body: replaceCollectionProductsSchema }), controller.replaceProducts);
  router.patch(
    '/:id/products/:productId/order',
    validate({ params: z.object({ id: idSchema, productId: idSchema }), body: updateCollectionProductOrderSchema }),
    controller.updateProductOrder,
  );
  router.delete('/:id/products/:productId', validate({ params: z.object({ id: idSchema, productId: idSchema }) }), controller.removeProduct);

  return router;
}
