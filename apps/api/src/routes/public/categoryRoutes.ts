import { Router } from 'express';
import { z } from 'zod';
import { createCategoryController } from '../../controllers/categoryController.js';
import { validate } from '../../middleware/validate.js';
import type { CategoryService } from '../../services/categoryService.js';
import {
  categorySlugSchema,
  publicCategoryListQuerySchema,
} from '../../validation/category.js';

const categoryParamsSchema = z.object({ slug: categorySlugSchema });

/** Public category routes. Mounted under /api/v1/categories. */
export function createCategoryRouter(categoryService: CategoryService): Router {
  const router = Router();
  const controller = createCategoryController(categoryService);

  router.get(
    '/',
    validate({ query: publicCategoryListQuerySchema }),
    controller.listPublicCategories,
  );
  router.get(
    '/:slug',
    validate({ params: categoryParamsSchema }),
    controller.getPublicCategoryBySlug,
  );

  return router;
}
