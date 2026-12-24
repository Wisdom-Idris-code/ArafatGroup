import type { Request, Response } from 'express';
import { PublicCatalogueService } from '../../services/publicCatalogueService.js';

export function createPublicProductController(service: PublicCatalogueService) {
  return {
    list: async (req: Request, res: Response) => {
      const query = req.query as Record<string, unknown>;
      const result = await service.listProducts({
        page: query.page as number | undefined,
        limit: query.limit as number | undefined,
        sort: query.sort as 'newest' | 'price-asc' | 'price-desc' | 'featured' | undefined,
        category: query.category as string | undefined,
        collection: query.collection as string | undefined,
        q: query.q as string | undefined,
        minPriceCents: query.minPriceCents as number | undefined,
        maxPriceCents: query.maxPriceCents as number | undefined,
        availability: query.availability as string[] | undefined,
        isFeatured: query.isFeatured as boolean | undefined,
      });
      res.json(result);
    },
    get: async (req: Request, res: Response) => {
      const product = await service.getProductBySlug(req.params.slug as string);
      res.json(product);
    },
    featured: async (req: Request, res: Response) => {
      const limit = Number(req.query.limit ?? 8);
      const items = await service.listFeatured(Number.isFinite(limit) ? limit : 8);
      res.json({ items });
    },
  };
}
