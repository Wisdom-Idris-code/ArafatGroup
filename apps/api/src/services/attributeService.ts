import type { AttributeType, Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../lib/errors.js';
import { slugify } from '../lib/slug.js';
import {
  toAdminAttribute,
  toAdminAttributeValue,
  type AdminAttribute,
  type AdminAttributeDetail,
  type AdminAttributeValue,
} from '../mappers/attribute.js';

export type CreateAttributeInput = {
  name: string;
  slug?: string;
  type: AttributeType;
  unit?: string;
  sortOrder?: number;
  isActive?: boolean;
};

export type UpdateAttributeInput = {
  name?: string;
  slug?: string;
  type?: AttributeType;
  unit?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type ListAttributesOptions = {
  type?: AttributeType;
  isActive?: boolean;
};

export type CreateAttributeValueInput = {
  value: string;
  slug?: string;
  sortOrder?: number;
  isActive?: boolean;
};

export type UpdateAttributeValueInput = {
  value?: string;
  slug?: string;
  sortOrder?: number;
  isActive?: boolean;
};

const adminAttributeSelect = {
  id: true,
  name: true,
  slug: true,
  type: true,
  unit: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.AttributeSelect;

const adminAttributeValueSelect = {
  id: true,
  attributeId: true,
  value: true,
  slug: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.AttributeValueSelect;

/**
 * Attribute service: global attributes, their values and type immutability.
 * Each write method owns one transaction. Read-only methods run directly
 * through Prisma without a transaction. Attribute routes are admin routes and
 * are added in Step 14.
 */
export class AttributeService {
  constructor(private readonly prisma: PrismaClient) {}

  async listAttributes(options: ListAttributesOptions = {}): Promise<AdminAttribute[]> {
    const where: Prisma.AttributeWhereInput = {};
    if (options.type !== undefined) where.type = options.type;
    if (options.isActive !== undefined) where.isActive = options.isActive;

    const rows = await this.prisma.attribute.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: adminAttributeSelect,
    });
    return rows.map(toAdminAttribute);
  }

  async getAttributeById(id: string): Promise<AdminAttributeDetail> {
    const row = await this.prisma.attribute.findUnique({
      where: { id },
      select: adminAttributeSelect,
    });
    if (!row) {
      throw new NotFoundError('Attribute not found.');
    }
    const values = await this.prisma.attributeValue.findMany({
      where: { attributeId: id },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: adminAttributeValueSelect,
    });
    return {
      ...toAdminAttribute(row),
      values: values.map(toAdminAttributeValue),
    };
  }

  async createAttribute(input: CreateAttributeInput): Promise<AdminAttribute> {
    const slug = input.slug ?? slugify(input.name);
    if (!slug) {
      throw new UnprocessableError('Attribute name must contain at least one letter or number.');
    }

    return this.prisma.$transaction(async (tx) => {
      const duplicate = await tx.attribute.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictError('An attribute with this slug already exists.');
      }

      const created = await tx.attribute.create({
        data: {
          name: input.name,
          slug,
          type: input.type,
          unit: input.unit ?? null,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
        },
        select: adminAttributeSelect,
      });
      return toAdminAttribute(created);
    });
  }

  async updateAttribute(id: string, patch: UpdateAttributeInput): Promise<AdminAttribute> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.attribute.findUnique({
        where: { id },
        select: { id: true, slug: true, type: true },
      });
      if (!current) {
        throw new NotFoundError('Attribute not found.');
      }

      if (patch.type !== undefined && patch.type !== current.type) {
        if (await attributeHasReferencesInTx(tx, id)) {
          throw new ConflictError('Attribute type cannot change after first use.');
        }
      }

      if (patch.slug !== undefined && patch.slug !== current.slug) {
        const duplicate = await tx.attribute.findUnique({
          where: { slug: patch.slug },
          select: { id: true },
        });
        if (duplicate && duplicate.id !== id) {
          throw new ConflictError('An attribute with this slug already exists.');
        }
      }

      const data: Prisma.AttributeUpdateInput = {};
      if (patch.name !== undefined) data.name = patch.name;
      if (patch.slug !== undefined) data.slug = patch.slug;
      if (patch.type !== undefined) data.type = patch.type;
      if (patch.unit !== undefined) data.unit = patch.unit;
      if (patch.sortOrder !== undefined) data.sortOrder = patch.sortOrder;
      if (patch.isActive !== undefined) data.isActive = patch.isActive;

      const updated = await tx.attribute.update({
        where: { id },
        data,
        select: adminAttributeSelect,
      });
      return toAdminAttribute(updated);
    });
  }

  async createAttributeValue(
    attributeId: string,
    input: CreateAttributeValueInput,
  ): Promise<AdminAttributeValue> {
    const slug = input.slug ?? slugify(input.value);
    if (!slug) {
      throw new UnprocessableError('Attribute value must contain at least one letter or number.');
    }

    return this.prisma.$transaction(async (tx) => {
      const attribute = await assertSelectAttributeInTx(tx, attributeId);

      const duplicate = await tx.attributeValue.findUnique({
        where: { attributeId_slug: { attributeId: attribute.id, slug } },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictError('An attribute value with this slug already exists.');
      }

      const created = await tx.attributeValue.create({
        data: {
          attributeId: attribute.id,
          value: input.value,
          slug,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
        },
        select: adminAttributeValueSelect,
      });
      return toAdminAttributeValue(created);
    });
  }

  async updateAttributeValue(
    attributeId: string,
    valueId: string,
    patch: UpdateAttributeValueInput,
  ): Promise<AdminAttributeValue> {
    return this.prisma.$transaction(async (tx) => {
      const attribute = await assertSelectAttributeInTx(tx, attributeId);

      const current = await tx.attributeValue.findUnique({
        where: { id: valueId },
        select: { id: true, attributeId: true, slug: true },
      });
      if (!current || current.attributeId !== attribute.id) {
        throw new NotFoundError('Attribute value not found.');
      }

      if (patch.slug !== undefined && patch.slug !== current.slug) {
        const duplicate = await tx.attributeValue.findUnique({
          where: { attributeId_slug: { attributeId: attribute.id, slug: patch.slug } },
          select: { id: true },
        });
        if (duplicate && duplicate.id !== valueId) {
          throw new ConflictError('An attribute value with this slug already exists.');
        }
      }

      const data: Prisma.AttributeValueUpdateInput = {};
      if (patch.value !== undefined) data.value = patch.value;
      if (patch.slug !== undefined) data.slug = patch.slug;
      if (patch.sortOrder !== undefined) data.sortOrder = patch.sortOrder;
      if (patch.isActive !== undefined) data.isActive = patch.isActive;

      const updated = await tx.attributeValue.update({
        where: { id: valueId },
        data,
        select: adminAttributeValueSelect,
      });
      return toAdminAttributeValue(updated);
    });
  }
}

/** Values exist only for SELECT attributes. */
async function assertSelectAttributeInTx(
  tx: Prisma.TransactionClient,
  attributeId: string,
): Promise<{ id: string; type: AttributeType }> {
  const attribute = await tx.attribute.findUnique({
    where: { id: attributeId },
    select: { id: true, type: true },
  });
  if (!attribute) {
    throw new NotFoundError('Attribute not found.');
  }
  if (attribute.type !== 'SELECT') {
    throw new UnprocessableError('Only a SELECT attribute can have values.');
  }
  return attribute;
}

/**
 * Type is immutable after first use: any AttributeValue, CategoryAttribute,
 * ProductAttribute or VariantOptionValue row makes the type final.
 */
async function attributeHasReferencesInTx(
  tx: Prisma.TransactionClient,
  attributeId: string,
): Promise<boolean> {
  const values = await tx.attributeValue.count({ where: { attributeId } });
  if (values > 0) return true;

  const categoryAssignments = await tx.categoryAttribute.count({ where: { attributeId } });
  if (categoryAssignments > 0) return true;

  const productAttributes = await tx.productAttribute.count({ where: { attributeId } });
  if (productAttributes > 0) return true;

  const variantOptions = await tx.variantOptionValue.count({ where: { attributeId } });
  return variantOptions > 0;
}
