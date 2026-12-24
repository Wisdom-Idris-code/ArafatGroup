import type { Request, Response } from 'express';
import type { CategoryService } from '../services/categoryService.js';

/** Thin HTTP handlers for the public category routes. */
export function createCategoryController(categoryService: CategoryService) {
  return {
    listPublicCategories: async (req: Request, res: Response): Promise<void> => {
      const tree = (req.query as { tree?: boolean }).tree === true;
      const result = await categoryService.listPublicCategories({ tree });
      res.json(result);
    },

    getPublicCategoryBySlug: async (req: Request, res: Response): Promise<void> => {
      const slug = (req.params as { slug?: string }).slug ?? '';
      const result = await categoryService.getPublicCategoryBySlug(slug);
      res.json(result);
    },
  };
}
