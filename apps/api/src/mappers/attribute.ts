export type AttributeTypeValue = 'SELECT' | 'SPECIFICATION';

/** Admin attribute fields. Attributes are managed only through admin routes. */
export type AdminAttribute = {
  id: string;
  name: string;
  slug: string;
  type: AttributeTypeValue;
  unit: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** Admin attribute value fields for a SELECT attribute. */
export type AdminAttributeValue = {
  id: string;
  attributeId: string;
  value: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
};

export type AdminAttributeDetail = AdminAttribute & {
  values: AdminAttributeValue[];
};

export function toAdminAttribute(row: AdminAttribute): AdminAttribute {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    type: row.type,
    unit: row.unit,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toAdminAttributeValue(row: AdminAttributeValue): AdminAttributeValue {
  return {
    id: row.id,
    attributeId: row.attributeId,
    value: row.value,
    slug: row.slug,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt,
  };
}
