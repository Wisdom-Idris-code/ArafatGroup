import type { Request, Response } from 'express';
import { InventoryService } from '../../services/inventoryService.js';

export function createInventoryController(service: InventoryService) {
  return {
    adjustProduct: async (req: Request, res: Response) => {
      const stock = await service.adjustStock({ targetType: 'SIMPLE', productId: req.params.id as string }, req.body);
      res.json(stock);
    },
    adjustVariant: async (req: Request, res: Response) => {
      const stock = await service.adjustStock({ targetType: 'VARIANT', variantId: req.params.variantId as string }, req.body);
      res.json(stock);
    },
    lowStock: async (_req: Request, res: Response) => {
      const items = await service.listLowStock();
      res.json(items);
    },
    productMovements: async (req: Request, res: Response) => {
      const items = await service.listProductMovements(req.params.id as string);
      res.json(items);
    },
    variantMovements: async (req: Request, res: Response) => {
      const items = await service.listVariantMovements(req.params.variantId as string);
      res.json(items);
    },
  };
}
