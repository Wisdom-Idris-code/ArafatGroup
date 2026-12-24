import type { Request, Response } from 'express';
import type { CollectionService } from '../services/collectionService.js';

/** Thin HTTP handlers for the public collection routes. */
export function createCollectionController(collectionService: CollectionService) {
  return {
    listPublicCollections: async (_req: Request, res: Response): Promise<void> => {
      const result = await collectionService.listPublicCollections();
      res.json(result);
    },

    getPublicCollectionBySlug: async (req: Request, res: Response): Promise<void> => {
      const slug = (req.params as { slug?: string }).slug ?? '';
      const result = await collectionService.getPublicCollectionBySlug(slug);
      res.json(result);
    },
  };
}
