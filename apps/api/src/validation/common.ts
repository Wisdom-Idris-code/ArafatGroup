import { z } from 'zod';

// Shared API-local validation primitives for catalogue schemas.
// Catalogue request schemas stay in apps/api/src/validation/.

/** Trimmed, non-empty identifier used in route parameters and payloads. */
export const idSchema = z.string().trim().min(1, 'Identifier is required.');

/** Trimmed, non-empty text value. */
export const textSchema = z.string().trim().min(1, 'Value is required.');
