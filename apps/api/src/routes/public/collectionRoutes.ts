import { Router } from 'express';
import { z } from 'zod';
import { createCollectionController } from '../../controllers/collectionController.js';
import { validate } from '../../middleware/validate.js';
import type { CollectionService } from '../../services/collectionService.js';
import { collectionSlugSchema } from '../../validation/collection.js';

const collectionParamsSchema = z.object({ slug: collectionSlugSchema });

/** Public collection routes. Mounted under /api/v1/collections. */
export function createCollectionRouter(collectionService: CollectionService): Router {
  const router = Router();
  const controller = createCollectionController(collectionService);

  router.get('/', controller.listPublicCollections);
  router.get(
    '/:slug',
    validate({ params: collectionParamsSchema }),
    controller.getPublicCollectionBySlug,
  );

  return router;
}
