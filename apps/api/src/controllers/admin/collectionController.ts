import type { Request, Response } from 'express';
import { CollectionService } from '../../services/collectionService.js';

export function createCollectionController(service: CollectionService) {
  return {
    list: async (req: Request, res: Response) => {
      const includeDeleted = req.query.includeDeleted === 'true';
      const collections = await service.listCollections({ includeDeleted });
      res.json(collections);
    },
    get: async (req: Request, res: Response) => {
      const collection = await service.getCollectionById(req.params.id as string);
      res.json(collection);
    },
    create: async (req: Request, res: Response) => {
      const collection = await service.createCollection(req.body);
      res.status(201).json(collection);
    },
    update: async (req: Request, res: Response) => {
      const collection = await service.updateCollection(req.params.id as string, req.body);
      res.json(collection);
    },
    softDelete: async (req: Request, res: Response) => {
      const collection = await service.softDeleteCollection(req.params.id as string);
      res.json(collection);
    },
    replaceProducts: async (req: Request, res: Response) => {
      const products = await service.replaceCollectionProducts(req.params.id as string, req.body.products);
      res.json(products);
    },
    updateProductOrder: async (req: Request, res: Response) => {
      const product = await service.updateCollectionProductOrder(req.params.id as string, req.params.productId as string, req.body.sortOrder);
      res.json(product);
    },
    removeProduct: async (req: Request, res: Response) => {
      const product = await service.removeCollectionProduct(req.params.id as string, req.params.productId as string);
      res.json(product);
    },
  };
}
