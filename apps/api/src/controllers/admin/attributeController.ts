import type { Request, Response } from 'express';
import { AttributeService } from '../../services/attributeService.js';

export function createAttributeController(service: AttributeService) {
  return {
    list: async (req: Request, res: Response) => {
      const query = req.query as { type?: 'SELECT' | 'SPECIFICATION'; isActive?: string };
      const attributes = await service.listAttributes({
        type: query.type,
        isActive: query.isActive === undefined ? undefined : query.isActive === 'true',
      });
      res.json(attributes);
    },
    get: async (req: Request, res: Response) => {
      const attribute = await service.getAttributeById(req.params.id as string);
      res.json(attribute);
    },
    create: async (req: Request, res: Response) => {
      const attribute = await service.createAttribute(req.body);
      res.status(201).json(attribute);
    },
    update: async (req: Request, res: Response) => {
      const attribute = await service.updateAttribute(req.params.id as string, req.body);
      res.json(attribute);
    },
    createValue: async (req: Request, res: Response) => {
      const value = await service.createAttributeValue(req.params.id as string, req.body);
      res.status(201).json(value);
    },
    updateValue: async (req: Request, res: Response) => {
      const value = await service.updateAttributeValue(req.params.id as string, req.params.valueId as string, req.body);
      res.json(value);
    },
  };
}
