-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('SIMPLE', 'VARIANT');

-- CreateEnum
CREATE TYPE "AvailabilityMode" AS ENUM ('AUTO', 'PREORDER', 'DISCONTINUED');

-- CreateEnum
CREATE TYPE "AttributeType" AS ENUM ('SELECT', 'SPECIFICATION');

-- CreateEnum
CREATE TYPE "InventoryBucket" AS ENUM ('ON_HAND', 'RESERVED');

-- CreateEnum
CREATE TYPE "InventoryReason" AS ENUM ('OPENING_STOCK', 'RESTOCK', 'SALE', 'ADJUSTMENT', 'CORRECTION', 'RESERVATION', 'RELEASE');

-- CreateEnum
CREATE TYPE "SkuOwnerType" AS ENUM ('PRODUCT', 'VARIANT');

-- CreateTable
CREATE TABLE "SkuRegistry" (
    "sku" TEXT NOT NULL,
    "ownerType" "SkuOwnerType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkuRegistry_pkey" PRIMARY KEY ("sku")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "parentId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "imagePublicId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CategoryAttribute" (
    "categoryId" TEXT NOT NULL,
    "attributeId" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "isVariantDefining" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CategoryAttribute_pkey" PRIMARY KEY ("categoryId","attributeId")
);

-- CreateTable
CREATE TABLE "Collection" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "imagePublicId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductCollection" (
    "productId" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductCollection_pkey" PRIMARY KEY ("productId","collectionId")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "shortDescription" TEXT,
    "description" TEXT,
    "type" "ProductType" NOT NULL DEFAULT 'SIMPLE',
    "sku" TEXT,
    "skuOwnerType" "SkuOwnerType",
    "priceCents" INTEGER,
    "salePriceCents" INTEGER,
    "inventoryQuantity" INTEGER,
    "reservedQuantity" INTEGER,
    "lowStockThreshold" INTEGER,
    "availabilityMode" "AvailabilityMode" NOT NULL DEFAULT 'AUTO',
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "widthMm" INTEGER,
    "heightMm" INTEGER,
    "depthMm" INTEGER,
    "weightGrams" INTEGER,
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL DEFAULT 'VARIANT',
    "sku" TEXT NOT NULL,
    "skuOwnerType" "SkuOwnerType" NOT NULL DEFAULT 'VARIANT',
    "name" TEXT,
    "priceCents" INTEGER NOT NULL,
    "salePriceCents" INTEGER,
    "inventoryQuantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "lowStockThreshold" INTEGER NOT NULL DEFAULT 0,
    "availabilityMode" "AvailabilityMode" NOT NULL DEFAULT 'AUTO',
    "optionSignature" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "cloudinaryPublicId" TEXT NOT NULL,
    "alt" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "format" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attribute" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "AttributeType" NOT NULL,
    "unit" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Attribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttributeValue" (
    "id" TEXT NOT NULL,
    "attributeId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttributeValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductAttribute" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "attributeId" TEXT NOT NULL,
    "attributeType" "AttributeType" NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductAttribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VariantOptionValue" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "attributeId" TEXT NOT NULL,
    "attributeType" "AttributeType" NOT NULL DEFAULT 'SELECT',
    "attributeValueId" TEXT NOT NULL,

    CONSTRAINT "VariantOptionValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryMovement" (
    "id" TEXT NOT NULL,
    "productId" TEXT,
    "variantId" TEXT,
    "targetType" "ProductType" NOT NULL,
    "bucket" "InventoryBucket" NOT NULL DEFAULT 'ON_HAND',
    "delta" INTEGER NOT NULL,
    "reason" "InventoryReason" NOT NULL,
    "correctsMovementId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SkuRegistry_sku_ownerType_key" ON "SkuRegistry"("sku", "ownerType");

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Category_parentId_idx" ON "Category"("parentId");

-- CreateIndex
CREATE INDEX "Category_isActive_sortOrder_idx" ON "Category"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "CategoryAttribute_attributeId_idx" ON "CategoryAttribute"("attributeId");

-- CreateIndex
CREATE INDEX "CategoryAttribute_categoryId_isVariantDefining_idx" ON "CategoryAttribute"("categoryId", "isVariantDefining");

-- CreateIndex
CREATE UNIQUE INDEX "Collection_slug_key" ON "Collection"("slug");

-- CreateIndex
CREATE INDEX "Collection_isActive_sortOrder_idx" ON "Collection"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "ProductCollection_collectionId_sortOrder_idx" ON "ProductCollection"("collectionId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE INDEX "Product_categoryId_status_idx" ON "Product"("categoryId", "status");

-- CreateIndex
CREATE INDEX "Product_type_status_idx" ON "Product"("type", "status");

-- CreateIndex
CREATE INDEX "Product_status_isFeatured_idx" ON "Product"("status", "isFeatured");

-- CreateIndex
CREATE INDEX "Product_deletedAt_idx" ON "Product"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Product_id_type_key" ON "Product"("id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

-- CreateIndex
CREATE INDEX "ProductVariant_productId_isActive_deletedAt_idx" ON "ProductVariant"("productId", "isActive", "deletedAt");

-- CreateIndex
CREATE INDEX "ProductVariant_productId_optionSignature_idx" ON "ProductVariant"("productId", "optionSignature");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_id_productId_key" ON "ProductVariant"("id", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_id_productType_key" ON "ProductVariant"("id", "productType");

-- CreateIndex
CREATE INDEX "ProductImage_productId_variantId_sortOrder_idx" ON "ProductImage"("productId", "variantId", "sortOrder");

-- CreateIndex
CREATE INDEX "ProductImage_variantId_idx" ON "ProductImage"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "Attribute_slug_key" ON "Attribute"("slug");

-- CreateIndex
CREATE INDEX "Attribute_type_isActive_idx" ON "Attribute"("type", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Attribute_id_type_key" ON "Attribute"("id", "type");

-- CreateIndex
CREATE INDEX "AttributeValue_attributeId_sortOrder_idx" ON "AttributeValue"("attributeId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "AttributeValue_id_attributeId_key" ON "AttributeValue"("id", "attributeId");

-- CreateIndex
CREATE UNIQUE INDEX "AttributeValue_attributeId_slug_key" ON "AttributeValue"("attributeId", "slug");

-- CreateIndex
CREATE INDEX "ProductAttribute_attributeId_attributeType_idx" ON "ProductAttribute"("attributeId", "attributeType");

-- CreateIndex
CREATE UNIQUE INDEX "ProductAttribute_productId_attributeId_key" ON "ProductAttribute"("productId", "attributeId");

-- CreateIndex
CREATE INDEX "VariantOptionValue_attributeId_attributeValueId_idx" ON "VariantOptionValue"("attributeId", "attributeValueId");

-- CreateIndex
CREATE UNIQUE INDEX "VariantOptionValue_variantId_attributeId_key" ON "VariantOptionValue"("variantId", "attributeId");

-- CreateIndex
CREATE INDEX "InventoryMovement_productId_createdAt_idx" ON "InventoryMovement"("productId", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryMovement_variantId_createdAt_idx" ON "InventoryMovement"("variantId", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryMovement_correctsMovementId_idx" ON "InventoryMovement"("correctsMovementId");

-- CreateIndex
CREATE INDEX "InventoryMovement_createdAt_idx" ON "InventoryMovement"("createdAt");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryAttribute" ADD CONSTRAINT "CategoryAttribute_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryAttribute" ADD CONSTRAINT "CategoryAttribute_attributeId_fkey" FOREIGN KEY ("attributeId") REFERENCES "Attribute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCollection" ADD CONSTRAINT "ProductCollection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCollection" ADD CONSTRAINT "ProductCollection_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttributeValue" ADD CONSTRAINT "AttributeValue_attributeId_fkey" FOREIGN KEY ("attributeId") REFERENCES "Attribute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductAttribute" ADD CONSTRAINT "ProductAttribute_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductAttribute" ADD CONSTRAINT "ProductAttribute_attributeId_attributeType_fkey" FOREIGN KEY ("attributeId", "attributeType") REFERENCES "Attribute"("id", "type") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariantOptionValue" ADD CONSTRAINT "VariantOptionValue_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariantOptionValue" ADD CONSTRAINT "VariantOptionValue_attributeId_attributeType_fkey" FOREIGN KEY ("attributeId", "attributeType") REFERENCES "Attribute"("id", "type") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariantOptionValue" ADD CONSTRAINT "VariantOptionValue_attributeValueId_attributeId_fkey" FOREIGN KEY ("attributeValueId", "attributeId") REFERENCES "AttributeValue"("id", "attributeId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_correctsMovementId_fkey" FOREIGN KEY ("correctsMovementId") REFERENCES "InventoryMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- ============================================================================
-- Phase 5 Step 4: database constraints, partial indexes and triggers approved
-- in architecture revision 3. These rules cannot be declared in schema.prisma.
-- ============================================================================

-- Product type and commercial fields agree
ALTER TABLE "Product"
  ADD CONSTRAINT product_type_commercial_fields CHECK (
    (type = 'SIMPLE'
      AND "sku" IS NOT NULL
      AND "skuOwnerType" = 'PRODUCT'
      AND "priceCents" IS NOT NULL
      AND "inventoryQuantity" IS NOT NULL
      AND "reservedQuantity" IS NOT NULL
      AND "lowStockThreshold" IS NOT NULL)
    OR
    (type = 'VARIANT'
      AND "sku" IS NULL
      AND "skuOwnerType" IS NULL
      AND "priceCents" IS NULL
      AND "salePriceCents" IS NULL
      AND "inventoryQuantity" IS NULL
      AND "reservedQuantity" IS NULL
      AND "lowStockThreshold" IS NULL)
  );

-- Featured products must be published
ALTER TABLE "Product"
  ADD CONSTRAINT product_featured_requires_published CHECK (
    "isFeatured" = false OR "status" = 'PUBLISHED'
  );

-- Structured product dimensions (millimetres) and weight (grams) must be positive when set
ALTER TABLE "Product"
  ADD CONSTRAINT product_dimensions_weight_valid CHECK (
    ("widthMm" IS NULL OR "widthMm" > 0)
    AND ("heightMm" IS NULL OR "heightMm" > 0)
    AND ("depthMm" IS NULL OR "depthMm" > 0)
    AND ("weightGrams" IS NULL OR "weightGrams" > 0)
  );

-- Global SKU registry: one SKU across products and variants, kept after archive and soft delete.
-- The unique index SkuRegistry_sku_ownerType_key is created by the generated migration.
ALTER TABLE "Product"
  ADD CONSTRAINT product_sku_registered
  FOREIGN KEY ("sku", "skuOwnerType")
  REFERENCES "SkuRegistry" ("sku", "ownerType")
  ON DELETE RESTRICT
  ON UPDATE RESTRICT;

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_sku_owner_type CHECK ("skuOwnerType" = 'VARIANT');

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_sku_registered
  FOREIGN KEY ("sku", "skuOwnerType")
  REFERENCES "SkuRegistry" ("sku", "ownerType")
  ON DELETE RESTRICT
  ON UPDATE RESTRICT;

-- Variants can exist only under VARIANT products.
-- Product_id_type_key and ProductVariant_id_productType_key are created by the generated migration.
ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_product_type_is_variant CHECK ("productType" = 'VARIANT');

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_belongs_to_variant_product
  FOREIGN KEY ("productId", "productType")
  REFERENCES "Product" ("id", "type")
  ON DELETE RESTRICT
  ON UPDATE RESTRICT;

-- Effective selling price is at least 50000 cents (USD 500) for products
ALTER TABLE "Product"
  ADD CONSTRAINT product_price_minimum CHECK (
    "priceCents" IS NULL OR "priceCents" >= 50000
  );

ALTER TABLE "Product"
  ADD CONSTRAINT product_sale_price_valid CHECK (
    "salePriceCents" IS NULL
    OR ("salePriceCents" >= 50000
        AND "priceCents" IS NOT NULL
        AND "salePriceCents" < "priceCents")
  );

ALTER TABLE "Product"
  ADD CONSTRAINT product_simple_stock_valid CHECK (
    (type = 'SIMPLE'
      AND "inventoryQuantity" >= 0
      AND "reservedQuantity" >= 0
      AND "reservedQuantity" <= "inventoryQuantity"
      AND "lowStockThreshold" >= 0)
    OR type = 'VARIANT'
  );

-- Effective selling price is at least 50000 cents (USD 500) for variants
ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_price_minimum CHECK ("priceCents" >= 50000);

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_sale_price_valid CHECK (
    "salePriceCents" IS NULL
    OR ("salePriceCents" >= 50000 AND "salePriceCents" < "priceCents")
  );

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_stock_valid CHECK (
    "inventoryQuantity" >= 0
    AND "reservedQuantity" >= 0
    AND "reservedQuantity" <= "inventoryQuantity"
    AND "lowStockThreshold" >= 0
  );

-- Varying option combinations are unique per product (ignores deleted variants)
CREATE UNIQUE INDEX variant_option_signature_unique_per_product
  ON "ProductVariant" ("productId", "optionSignature")
  WHERE "deletedAt" IS NULL;

-- Variant images must belong to the image's product.
-- ProductVariant_id_productId_key is created by the generated migration.
ALTER TABLE "ProductImage"
  ADD CONSTRAINT product_image_variant_same_product
  FOREIGN KEY ("variantId", "productId")
  REFERENCES "ProductVariant" ("id", "productId")
  ON DELETE RESTRICT
  ON UPDATE CASCADE;

-- One primary product-level image per product, one primary image per variant
CREATE UNIQUE INDEX product_image_one_primary_per_product
  ON "ProductImage" ("productId")
  WHERE "isPrimary" = true AND "variantId" IS NULL;

CREATE UNIQUE INDEX product_image_one_primary_per_variant
  ON "ProductImage" ("variantId")
  WHERE "isPrimary" = true AND "variantId" IS NOT NULL;

-- Only SELECT attributes can define variant options.
-- SELECT attributes may also be used as specifications, so ProductAttribute has
-- no SPECIFICATION-only check; its composite foreign key keeps attributeType
-- equal to Attribute.type.
ALTER TABLE "VariantOptionValue"
  ADD CONSTRAINT variant_option_is_select CHECK ("attributeType" = 'SELECT');

-- Only a SELECT attribute can be designated as a variant-defining category attribute
CREATE OR REPLACE FUNCTION enforce_category_attribute_variant_defining()
RETURNS trigger AS $$
DECLARE
  attr_type "AttributeType";
BEGIN
  IF NEW."isVariantDefining" THEN
    SELECT "type" INTO attr_type FROM "Attribute" WHERE "id" = NEW."attributeId";
    IF attr_type IS DISTINCT FROM 'SELECT' THEN
      RAISE EXCEPTION 'Only SELECT attributes can be variant-defining';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER category_attribute_variant_defining_select
  BEFORE INSERT OR UPDATE OF "isVariantDefining", "attributeId" ON "CategoryAttribute"
  FOR EACH ROW EXECUTE FUNCTION enforce_category_attribute_variant_defining();

-- Inventory movement: exactly one target, correct target kind, non-zero delta
ALTER TABLE "InventoryMovement"
  ADD CONSTRAINT inventory_movement_target_valid CHECK (
    ("productId" IS NOT NULL AND "targetType" = 'SIMPLE' AND "variantId" IS NULL)
    OR
    ("variantId" IS NOT NULL AND "targetType" = 'VARIANT' AND "productId" IS NULL)
  );

ALTER TABLE "InventoryMovement"
  ADD CONSTRAINT inventory_movement_nonzero_delta CHECK ("delta" <> 0);

-- A product movement targets a SIMPLE product only.
-- Product_id_type_key is created by the generated migration.
ALTER TABLE "InventoryMovement"
  ADD CONSTRAINT inventory_movement_product_is_simple
  FOREIGN KEY ("productId", "targetType")
  REFERENCES "Product" ("id", "type")
  ON DELETE RESTRICT
  ON UPDATE RESTRICT;

-- A variant movement targets a ProductVariant whose productType is VARIANT only.
-- ProductVariant_id_productType_key is created by the generated migration.
ALTER TABLE "InventoryMovement"
  ADD CONSTRAINT inventory_movement_variant_of_variant_product
  FOREIGN KEY ("variantId", "targetType")
  REFERENCES "ProductVariant" ("id", "productType")
  ON DELETE RESTRICT
  ON UPDATE RESTRICT;

-- Inventory movements are immutable: reject UPDATE and DELETE
CREATE OR REPLACE FUNCTION prevent_inventory_movement_change()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'InventoryMovement rows are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER inventory_movement_immutable
  BEFORE UPDATE OR DELETE ON "InventoryMovement"
  FOR EACH ROW EXECUTE FUNCTION prevent_inventory_movement_change();

-- TRUNCATE bypasses row-level triggers, so reject it as well.
CREATE TRIGGER inventory_movement_no_truncate
  BEFORE TRUNCATE ON "InventoryMovement"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_change();

-- SKU registry rows are permanent: reject UPDATE and DELETE, including for
-- archived, soft-deleted and replaced SKUs. Old SKU rows stay after SKU changes.
CREATE OR REPLACE FUNCTION prevent_sku_registry_change()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'SkuRegistry rows are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sku_registry_immutable
  BEFORE UPDATE OR DELETE ON "SkuRegistry"
  FOR EACH ROW EXECUTE FUNCTION prevent_sku_registry_change();

-- TRUNCATE bypasses row-level triggers, so reject it as well.
CREATE TRIGGER sku_registry_no_truncate
  BEFORE TRUNCATE ON "SkuRegistry"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_sku_registry_change();
