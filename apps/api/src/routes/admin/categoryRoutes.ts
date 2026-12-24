import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { idSchema } from '../../validation/common.js';
import { createCategorySchema, updateCategorySchema, replaceCategoryAttributesSchema } from '../../validation/category.js';
import { CategoryService } from '../../services/categoryService.js';
import { createCategoryController } from '../../controllers/admin/categoryController.js';

export function createCategoryRouter(service: CategoryService): Router {
  const router = Router();
  const controller = createCategoryController(service);

  router.get('/', controller.list);
  router.get('/:id', validate({ params: z.object({ id: idSchema }) }), controller.get);
  router.post('/', validate({ body: createCategorySchema }), controller.create);
  router.patch('/:id', validate({ params: z.object({ id: idSchema }), body: updateCategorySchema }), controller.update);
  router.delete('/:id', validate({ params: z.object({ id: idSchema }) }), controller.softDelete);
  router.put('/:id/attributes', validate({ params: z.object({ id: idSchema }), body: replaceCategoryAttributesSchema }), controller.replaceAttributes);

  return router;
}
