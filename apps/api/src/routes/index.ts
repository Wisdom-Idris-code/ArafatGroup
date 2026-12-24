import { Router } from 'express';
import { getPrismaClient } from '../lib/prisma.js';
import { CategoryService } from '../services/categoryService.js';
import { CollectionService } from '../services/collectionService.js';
import { ProductService } from '../services/productService.js';
import { ProductVariantService } from '../services/productVariantService.js';
import { ProductImageService } from '../services/productImageService.js';
import { InventoryService } from '../services/inventoryService.js';
import { AttributeService } from '../services/attributeService.js';
import { PublicCatalogueService } from '../services/publicCatalogueService.js';
import { requireAdmin } from '../middleware/auth.js';
import { createCategoryRouter as createPublicCategoryRouter } from './public/categoryRoutes.js';
import { createCollectionRouter as createPublicCollectionRouter } from './public/collectionRoutes.js';
import { createPublicProductRouter } from './public/productRoutes.js';
import { createAuthRouter } from './admin/authRoutes.js';
import { createProductRouter } from './admin/productRoutes.js';
import { createVariantRouter } from './admin/variantRoutes.js';
import { createImageRouter } from './admin/imageRoutes.js';
import { createInventoryRouter } from './admin/inventoryRoutes.js';
import { createCategoryRouter as createAdminCategoryRouter } from './admin/categoryRoutes.js';
import { createCollectionRouter as createAdminCollectionRouter } from './admin/collectionRoutes.js';
import { createAttributeRouter } from './admin/attributeRoutes.js';

export function createApiRouter(): Router {
  const prisma = getPrismaClient();
  const categoryService = new CategoryService(prisma);
  const collectionService = new CollectionService(prisma);
  const productService = new ProductService(prisma);
  const variantService = new ProductVariantService(prisma);
  const imageService = new ProductImageService(prisma);
  const inventoryService = new InventoryService(prisma);
  const attributeService = new AttributeService(prisma);
  const publicCatalogueService = new PublicCatalogueService(prisma);

  const router = Router();

  // Public routes.
  router.use('/categories', createPublicCategoryRouter(categoryService));
  router.use('/collections', createPublicCollectionRouter(collectionService));
  router.use('/products', createPublicProductRouter(publicCatalogueService));

  // Admin auth (unprotected login).
  const adminRouter = Router();
  adminRouter.use('/auth', createAuthRouter());

  // Protected admin routes.
  adminRouter.use(requireAdmin);
  adminRouter.use('/products', createProductRouter(productService));
  adminRouter.use('/', createVariantRouter(variantService));
  adminRouter.use('/', createImageRouter(imageService));
  adminRouter.use('/', createInventoryRouter(inventoryService));
  adminRouter.use('/categories', createAdminCategoryRouter(categoryService));
  adminRouter.use('/collections', createAdminCollectionRouter(collectionService));
  adminRouter.use('/attributes', createAttributeRouter(attributeService));

  router.use('/admin', adminRouter);

  return router;
}
