import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { idSchema } from '../../validation/common.js';
import { createAttributeSchema, updateAttributeSchema, createAttributeValueSchema, updateAttributeValueSchema } from '../../validation/attribute.js';
import { AttributeService } from '../../services/attributeService.js';
import { createAttributeController } from '../../controllers/admin/attributeController.js';

export function createAttributeRouter(service: AttributeService): Router {
  const router = Router();
  const controller = createAttributeController(service);

  router.get('/', controller.list);
  router.get('/:id', validate({ params: z.object({ id: idSchema }) }), controller.get);
  router.post('/', validate({ body: createAttributeSchema }), controller.create);
  router.patch('/:id', validate({ params: z.object({ id: idSchema }), body: updateAttributeSchema }), controller.update);
  router.post('/:id/values', validate({ params: z.object({ id: idSchema }), body: createAttributeValueSchema }), controller.createValue);
  router.patch('/:id/values/:valueId', validate({ params: z.object({ id: idSchema, valueId: idSchema }), body: updateAttributeValueSchema }), controller.updateValue);

  return router;
}
