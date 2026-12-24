/**
 * Read-only Cloudinary asset discovery.
 *
 * Lists image assets in the configured Cloudinary account and writes metadata
 * to apps/api/.local/cloudinary-inventory.json (git-ignored).
 *
 * This script never uploads, renames or deletes assets.
 * It never prints credentials or secrets.
 *
 * Run: npm run media:inspect -w @arafat/api
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import { env, getCloudinaryConfig } from '../src/config/env.js';

const PAGE_SIZE = 500;
const MAX_PAGES = 20;

type ReportAsset = {
  publicId: string;
  folder: string | null;
  assetFolder: string | null;
  format: string;
  width: number;
  height: number;
  bytes: number;
  createdAt: string;
  tags: string[];
};

type Report = {
  generatedAt: string;
  count: number;
  truncated: boolean;
  assets: ReportAsset[];
};

function toAsset(raw: unknown): ReportAsset | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const item = raw as Record<string, unknown>;
  const publicId = typeof item.public_id === 'string' ? item.public_id : '';
  if (!publicId) return null;

  return {
    publicId,
    folder: typeof item.folder === 'string' ? item.folder : null,
    assetFolder: typeof item.asset_folder === 'string' ? item.asset_folder : null,
    format: typeof item.format === 'string' ? item.format : '',
    width: typeof item.width === 'number' ? item.width : 0,
    height: typeof item.height === 'number' ? item.height : 0,
    bytes: typeof item.bytes === 'number' ? item.bytes : 0,
    createdAt: typeof item.created_at === 'string' ? item.created_at : '',
    tags: Array.isArray(item.tags)
      ? item.tags.filter((tag): tag is string => typeof tag === 'string')
      : [],
  };
}

async function main() {
  const config = getCloudinaryConfig();
  if (!config) {
    console.error(
      '[media] Cloudinary is not configured. Add CLOUDINARY_URL, or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to the root .env file.',
    );
    process.exit(1);
  }

  cloudinary.config({
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true,
  });

  const assets: ReportAsset[] = [];
  let cursor: string | undefined;
  let pages = 0;

  do {
    const page = await cloudinary.api.resources({
      resource_type: 'image',
      type: 'upload',
      max_results: PAGE_SIZE,
      direction: 'asc',
      ...(cursor ? { next_cursor: cursor } : {}),
    });

    for (const raw of page.resources ?? []) {
      const asset = toAsset(raw);
      if (asset) assets.push(asset);
    }

    cursor =
      typeof page.next_cursor === 'string' && page.next_cursor.length > 0
        ? page.next_cursor
        : undefined;
    pages += 1;
  } while (cursor && pages < MAX_PAGES);

  const report: Report = {
    generatedAt: new Date().toISOString(),
    count: assets.length,
    truncated: Boolean(cursor),
    assets,
  };

  const here = dirname(fileURLToPath(import.meta.url));
  const outPath = resolve(here, '../.local/cloudinary-inventory.json');
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(`[media] ${assets.length} image assets listed (${env.NODE_ENV}).`);
  if (cursor) {
    console.log('[media] More assets exist. Raise MAX_PAGES to list all of them.');
  }
  console.log('[media] Inventory saved to apps/api/.local/cloudinary-inventory.json');
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`[media] Discovery failed: ${message}`);
  process.exit(1);
});
