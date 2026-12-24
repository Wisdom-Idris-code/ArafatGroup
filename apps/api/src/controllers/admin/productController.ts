import type { Request, Response } from 'express';
import { ProductService } from '../../services/productService.js';

export function createProductController(productService: ProductService) {
  return {
    list: async (req: Request, res: Response) => {
      const result = await productService.listAdminProducts(req.query as Record<string, unknown>);
      res.json(result);
    },
    create: async (req: Request, res: Response) => {
      const product = await productService.createProduct(req.body);
      res.status(201).json(product);
    },
    get: async (req: Request, res: Response) => {
      const product = await productService.getProductById(req.params.id as string);
      res.json(product);
    },
    update: async (req: Request, res: Response) => {
      const product = await productService.updateProduct(req.params.id as string, req.body);
      res.json(product);
    },
    changeStatus: async (req: Request, res: Response) => {
      const product = await productService.changeProductStatus(req.params.id as string, req.body.status);
      res.json(product);
    },
    setFeatured: async (req: Request, res: Response) => {
      const product = await productService.setProductFeatured(req.params.id as string, req.body.isFeatured);
      res.json(product);
    },
    moveCategory: async (req: Request, res: Response) => {
      const product = await productService.moveProductCategory(req.params.id as string, req.body.categoryId);
      res.json(product);
    },
    softDelete: async (req: Request, res: Response) => {
      const product = await productService.softDeleteProduct(req.params.id as string);
      res.json(product);
    },
  };
}
