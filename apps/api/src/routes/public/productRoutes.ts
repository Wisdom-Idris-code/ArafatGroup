import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { z } from 'zod';
import { publicProductListQuerySchema } from '../../validation/publicProduct.js';
import { PublicCatalogueService } from '../../services/publicCatalogueService.js';
import { createPublicProductController } from '../../controllers/public/productController.js';

export function createPublicProductRouter(service: PublicCatalogueService): Router {
  const router = Router();
  const controller = createPublicProductController(service);

  router.get('/featured', controller.featured);
  router.get('/', validate({ query: publicProductListQuerySchema }), controller.list);
  router.get('/:slug', validate({ params: z.object({ slug: z.string().trim().min(1) }) }), controller.get);

  return router;
}
