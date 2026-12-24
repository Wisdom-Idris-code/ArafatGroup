import type { Request, Response } from 'express';
import { ProductImageService } from '../../services/productImageService.js';

export function createImageController(service: ProductImageService) {
  return {
    listByProduct: async (req: Request, res: Response) => {
      const images = await service.listImagesByProduct(req.params.productId as string);
      res.json(images);
    },
    addProduct: async (req: Request, res: Response) => {
      const image = await service.addProductImage(req.params.productId as string, req.body);
      res.status(201).json(image);
    },
    addVariant: async (req: Request, res: Response) => {
      const image = await service.addVariantImage(req.params.productId as string, req.params.variantId as string, req.body);
      res.status(201).json(image);
    },
    update: async (req: Request, res: Response) => {
      const image = await service.updateImage(req.params.imageId as string, req.body);
      res.json(image);
    },
    remove: async (req: Request, res: Response) => {
      const image = await service.removeImage(req.params.imageId as string);
      res.json(image);
    },
  };
}
