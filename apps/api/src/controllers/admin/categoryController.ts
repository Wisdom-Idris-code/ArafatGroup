import type { Request, Response } from 'express';
import { CategoryService } from '../../services/categoryService.js';

export function createCategoryController(service: CategoryService) {
  return {
    list: async (_req: Request, res: Response) => {
      const categories = await service.listAdminCategories();
      res.json(categories);
    },
    get: async (req: Request, res: Response) => {
      const category = await service.getAdminCategoryById(req.params.id as string);
      res.json(category);
    },
    create: async (req: Request, res: Response) => {
      const category = await service.createCategory(req.body);
      res.status(201).json(category);
    },
    update: async (req: Request, res: Response) => {
      const category = await service.updateCategory(req.params.id as string, req.body);
      res.json(category);
    },
    softDelete: async (req: Request, res: Response) => {
      const category = await service.softDeleteCategory(req.params.id as string);
      res.json(category);
    },
    replaceAttributes: async (req: Request, res: Response) => {
      const category = await service.replaceCategoryAttributes(req.params.id as string, req.body.attributes);
      res.json(category);
    },
  };
}
