import type { Request, Response } from 'express';
import { ProductVariantService } from '../../services/productVariantService.js';

export function createVariantController(service: ProductVariantService) {
  return {
    listByProduct: async (req: Request, res: Response) => {
      const variants = await service.listVariantsByProduct(req.params.productId as string);
      res.json(variants);
    },
    create: async (req: Request, res: Response) => {
      const variant = await service.createVariant(req.params.productId as string, req.body);
      res.status(201).json(variant);
    },
    get: async (req: Request, res: Response) => {
      const variant = await service.getVariantById(req.params.id as string);
      res.json(variant);
    },
    update: async (req: Request, res: Response) => {
      const variant = await service.updateVariant(req.params.id as string, req.body);
      res.json(variant);
    },
    softDelete: async (req: Request, res: Response) => {
      const variant = await service.softDeleteVariant(req.params.id as string);
      res.json(variant);
    },
  };
}
