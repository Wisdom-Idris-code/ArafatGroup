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
import { AdminAuthService } from '../services/adminAuthService.js';
import { CustomerAuthService } from '../services/customerAuthService.js';
import { CartService } from '../services/cartService.js';
import { OrderService } from '../services/orderService.js';
import {
  createOptionalCustomer,
  createRequireAdmin,
  createRequireCustomer,
} from '../middleware/auth.js';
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
import { createAdminOrderRouter } from './admin/orderRoutes.js';
import { createCustomerAuthRouter } from './authRoutes.js';
import { createCartRouter } from './cartRoutes.js';
import { createOrderRouter } from './orderRoutes.js';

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
  const adminAuthService = new AdminAuthService(prisma);
  const customerAuthService = new CustomerAuthService(prisma);
  const cartService = new CartService(prisma);
  const orderService = new OrderService(prisma);

  const requireAdmin = createRequireAdmin(adminAuthService);
  const requireCustomer = createRequireCustomer(customerAuthService);
  const optionalCustomer = createOptionalCustomer(customerAuthService);

  const router = Router();

  // Public routes.
  router.use('/categories', createPublicCategoryRouter(categoryService));
  router.use('/collections', createPublicCollectionRouter(collectionService));
  router.use('/products', createPublicProductRouter(publicCatalogueService));

  // Customer authentication (separate from admin).
  router.use(
    '/auth',
    createCustomerAuthRouter({ customerAuthService, cartService, requireCustomer }),
  );

  // Persistent carts for guests and customers.
  router.use('/cart', optionalCustomer, createCartRouter(cartService));

  // Order creation for guests and customers.
  router.use('/orders', optionalCustomer, createOrderRouter(orderService));

  // Admin auth (unprotected login, me, logout).
  const adminRouter = Router();
  adminRouter.use('/auth', createAuthRouter(adminAuthService));

  // Protected admin routes.
  adminRouter.use(requireAdmin);
  adminRouter.use('/products', createProductRouter(productService));
  adminRouter.use('/orders', createAdminOrderRouter(orderService));
  adminRouter.use('/', createVariantRouter(variantService));
  adminRouter.use('/', createImageRouter(imageService));
  adminRouter.use('/', createInventoryRouter(inventoryService));
  adminRouter.use('/categories', createAdminCategoryRouter(categoryService));
  adminRouter.use('/collections', createAdminCollectionRouter(collectionService));
  adminRouter.use('/attributes', createAttributeRouter(attributeService));

  router.use('/admin', adminRouter);

  return router;
}
