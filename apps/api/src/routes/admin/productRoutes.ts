import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { idSchema } from '../../validation/common.js';
import { adminProductListQuerySchema, createProductSchema, updateProductSchema } from '../../validation/product.js';
import { ProductService } from '../../services/productService.js';
import { createProductController } from '../../controllers/admin/productController.js';

const statusSchema = z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) }).strict();
const featuredSchema = z.object({ isFeatured: z.boolean() }).strict();
const categorySchema = z.object({ categoryId: z.string().trim().min(1) }).strict();

export function createProductRouter(productService: ProductService): Router {
  const router = Router();
  const controller = createProductController(productService);

  router.get('/', validate({ query: adminProductListQuerySchema }), controller.list);
  router.post('/', validate({ body: createProductSchema }), controller.create);
  router.get('/:id', validate({ params: z.object({ id: idSchema }) }), controller.get);
  router.patch('/:id', validate({ params: z.object({ id: idSchema }), body: updateProductSchema }), controller.update);
  router.patch('/:id/status', validate({ params: z.object({ id: idSchema }), body: statusSchema }), controller.changeStatus);
  router.patch('/:id/featured', validate({ params: z.object({ id: idSchema }), body: featuredSchema }), controller.setFeatured);
  router.patch('/:id/category', validate({ params: z.object({ id: idSchema }), body: categorySchema }), controller.moveCategory);
  router.delete('/:id', validate({ params: z.object({ id: idSchema }) }), controller.softDelete);

  return router;
}
