// Cloudinary media manifest for ARAFAT GROUP.
// Generated from the approved Phase 4 asset mapping.
// Read-only with respect to Cloudinary: this file only stores metadata.
// Cloudinary is the exclusive image delivery provider.

export type MediaPublicationStatus =
  | 'requires-verification'
  | 'blocked-pending-licence-verification'
  | 'requires-source-verification'
  | 'requires-source-and-rights-verification';

export type MediaImageType = 'lifestyle' | 'product';

export type MediaCategory =
  | 'hero'
  | 'living-room'
  | 'bedroom'
  | 'dining'
  | 'office'
  | 'accent';

export type MediaAsset = {
  number: number;
  publicId: string;
  alt: string;
  width: number;
  height: number;
  format: 'jpg' | 'png';
  bytes: number;
  category: MediaCategory;
  placements: string[];
  type: MediaImageType;
  publicationStatus: MediaPublicationStatus;
};

export const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? '';

export type CloudinaryQuality = 'auto' | 'good' | 'best';

export function cloudinaryUrl(
  publicId: string,
  width: number,
  options?: {
    height?: number;
    crop?: 'limit' | 'fill';
    gravity?: 'auto' | 'center';
    quality?: CloudinaryQuality;
  },
): string {
  const crop = options?.crop ?? 'limit';
  const quality = options?.quality ?? 'good';
  const qualityToken =
    quality === 'best' ? 'q_auto:best' : quality === 'good' ? 'q_auto:good' : 'q_auto';
  const parts = ['f_auto', qualityToken, `w_${width}`, crop === 'fill' ? 'c_fill' : 'c_limit'];
  if (options?.height) parts.push(`h_${options.height}`);
  if (options?.gravity) parts.push(`g_${options.gravity}`);
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/${parts.join(',')}/${publicId}`;
}

export function cloudinarySrcSet(
  publicId: string,
  widths: number[],
  options?: { quality?: CloudinaryQuality },
): string {
  return widths
    .map((w) => `${cloudinaryUrl(publicId, w, { quality: options?.quality })} ${w}w`)
    .join(', ');
}

export const MEDIA_WIDTHS = [360, 480, 640, 768, 1024, 1280, 1363] as const;

export const mediaAssets: MediaAsset[] = [
  {
    "number": 7,
    "publicId": "Accent_lounge_chair",
    "alt": "Cream rounded lounge chair on a white background.",
    "width": 601,
    "height": 547,
    "format": "png",
    "bytes": 332247,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 8,
    "publicId": "Elegant_Green_Accent_Chair_for_a_Cozy_Living_Room",
    "alt": "Olive green tufted armchair beside a window.",
    "width": 736,
    "height": 1104,
    "format": "jpg",
    "bytes": 129804,
    "category": "living-room",
    "placements": [
      "living-room-product"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 10,
    "publicId": "Center_table_available_Can_be_customized_in_different_colors_designs_and_sizes_Dm_to_customize_yours_Jhamsikhel_Beside_The_British_School_9865471448___9823378996_Delivery_all_over_Nepal_namaslay_namasl",
    "alt": "Two round black coffee tables with a sofa in the background.",
    "width": 736,
    "height": 734,
    "format": "jpg",
    "bytes": 122163,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "coffee-table-collection"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-source-and-rights-verification"
  },
  {
    "number": 11,
    "publicId": "Coffee_tables_that_combine_practicality_and_style",
    "alt": "Black sculptural coffee table with a drawer.",
    "width": 736,
    "height": 736,
    "format": "jpg",
    "bytes": 86829,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "coffee-table-collection"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 17,
    "publicId": "download_1",
    "alt": "Cream channel-tufted sofa with rust cushions on a white background.",
    "width": 735,
    "height": 490,
    "format": "jpg",
    "bytes": 28432,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 18,
    "publicId": "download_3",
    "alt": "Beige sofa with gold legs in a room.",
    "width": 720,
    "height": 636,
    "format": "jpg",
    "bytes": 41882,
    "category": "living-room",
    "placements": [
      "living-room-product"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 20,
    "publicId": "Home",
    "alt": "Curved cream sofa with a green cushion in a beige room.",
    "width": 736,
    "height": 736,
    "format": "jpg",
    "bytes": 71065,
    "category": "living-room",
    "placements": [
      "living-room-editorial"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 21,
    "publicId": "download_4",
    "alt": "Walnut round coffee table with a vase and wall art.",
    "width": 736,
    "height": 1103,
    "format": "jpg",
    "bytes": 70964,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "coffee-table-collection"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 22,
    "publicId": "download_2",
    "alt": "Two curved armchairs with a side table, lamp and wall art.",
    "width": 736,
    "height": 736,
    "format": "jpg",
    "bytes": 82358,
    "category": "living-room",
    "placements": [
      "living-room-product"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 24,
    "publicId": "download_5",
    "alt": "Two round walnut coffee tables with black bases.",
    "width": 736,
    "height": 718,
    "format": "jpg",
    "bytes": 109997,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "coffee-table-collection"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 27,
    "publicId": "download_7",
    "alt": "Black round table with two orange chairs and pendant lights.",
    "width": 736,
    "height": 1105,
    "format": "jpg",
    "bytes": 72715,
    "category": "dining",
    "placements": [
      "dining-lifestyle"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 28,
    "publicId": "download_6",
    "alt": "Round walnut side table with vases by a window.",
    "width": 736,
    "height": 931,
    "format": "jpg",
    "bytes": 89828,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "accent-furniture"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 31,
    "publicId": "download_12",
    "alt": "Cream tufted headboard bed in a warm room.",
    "width": 720,
    "height": 960,
    "format": "jpg",
    "bytes": 75147,
    "category": "bedroom",
    "placements": [
      "bedroom-lifestyle"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 32,
    "publicId": "download_11",
    "alt": "Walnut open wardrobe with interior lighting.",
    "width": 675,
    "height": 1200,
    "format": "jpg",
    "bytes": 80271,
    "category": "bedroom",
    "placements": [
      "bedroom-product",
      "bedroom-storage"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 33,
    "publicId": "download_8",
    "alt": "Black rectangular dining table with six chairs.",
    "width": 735,
    "height": 708,
    "format": "jpg",
    "bytes": 42775,
    "category": "dining",
    "placements": [
      "dining-product"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 35,
    "publicId": "download_15",
    "alt": "Cream boucle bed frame on a beige background.",
    "width": 735,
    "height": 737,
    "format": "jpg",
    "bytes": 32280,
    "category": "bedroom",
    "placements": [
      "bedroom-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 37,
    "publicId": "download_17",
    "alt": "Walnut fluted media console.",
    "width": 736,
    "height": 799,
    "format": "jpg",
    "bytes": 45488,
    "category": "accent",
    "placements": [
      "accent-furniture"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 38,
    "publicId": "download_16",
    "alt": "Deep red velvet armchair and ottoman in sunlight.",
    "width": 736,
    "height": 1308,
    "format": "jpg",
    "bytes": 80388,
    "category": "living-room",
    "placements": [
      "accent-editorial"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 42,
    "publicId": "Luxury_King_office_Set",
    "alt": "Black and gold executive desk and chair in an office.",
    "width": 640,
    "height": 1138,
    "format": "jpg",
    "bytes": 62946,
    "category": "office",
    "placements": [
      "office-product"
    ],
    "type": "product",
    "publicationStatus": "requires-source-and-rights-verification"
  },
  {
    "number": 44,
    "publicId": "download_22",
    "alt": "Walnut desk with a grey frame, black chair and shelves.",
    "width": 736,
    "height": 562,
    "format": "jpg",
    "bytes": 57254,
    "category": "office",
    "placements": [
      "office-product"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 45,
    "publicId": "download_21",
    "alt": "Walnut desk with drawers, chair and plant by a window.",
    "width": 736,
    "height": 736,
    "format": "jpg",
    "bytes": 51653,
    "category": "office",
    "placements": [
      "office-product"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 47,
    "publicId": "Modern_Black_Upholstered_Bed_Frame_With_Gold_Detail",
    "alt": "Charcoal upholstered bed frame with gold details.",
    "width": 499,
    "height": 715,
    "format": "jpg",
    "bytes": 24223,
    "category": "bedroom",
    "placements": [
      "bedroom-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 49,
    "publicId": "download_23",
    "alt": "Black mesh office chair with a chrome base on white.",
    "width": 736,
    "height": 1074,
    "format": "jpg",
    "bytes": 107196,
    "category": "office",
    "placements": [
      "office-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 50,
    "publicId": "luxury_upholstered_king_bed",
    "alt": "Cream curved bed in a panelled beige bedroom.",
    "width": 676,
    "height": 459,
    "format": "png",
    "bytes": 355511,
    "category": "bedroom",
    "placements": [
      "bedroom-lifestyle",
      "bedroom-hero"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 54,
    "publicId": "Dream_positivity____",
    "alt": "Emerald green velvet bed with a chandelier and curtains.",
    "width": 736,
    "height": 981,
    "format": "jpg",
    "bytes": 72549,
    "category": "bedroom",
    "placements": [
      "bedroom-editorial"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 55,
    "publicId": "Modern_Minimalist_Bedroom_Design_Ideas_2026___Cozy_Luxury_Bedroom_Decor_with_Black_Platform_Bed",
    "alt": "Black platform bed with beige bedding in a minimal bedroom.",
    "width": 736,
    "height": 1104,
    "format": "jpg",
    "bytes": 66412,
    "category": "bedroom",
    "placements": [
      "bedroom-lifestyle"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 57,
    "publicId": "Poltrona_Luxuosa_Ibiza_Confortável_Tecido_Bucle_Para_Sala_e_Recepção_Premium___Shopee_Brasil",
    "alt": "Two cream boucle armchairs with a walnut coffee table.",
    "width": 736,
    "height": 736,
    "format": "jpg",
    "bytes": 81816,
    "category": "living-room",
    "placements": [
      "living-room-editorial"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-source-and-rights-verification"
  },
  {
    "number": 59,
    "publicId": "premium_beige_3_seater_sofa",
    "alt": "Curved cream boucle three-seater sofa with bolster cushions.",
    "width": 681,
    "height": 520,
    "format": "png",
    "bytes": 398143,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "featured-product-candidate",
      "secondary-hero"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 60,
    "publicId": "Self_Centered_Office_Chair",
    "alt": "Black leather cantilever office chair on white.",
    "width": 735,
    "height": 1003,
    "format": "jpg",
    "bytes": 56455,
    "category": "office",
    "placements": [
      "office-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 61,
    "publicId": "Sillon_Tapizado_Piel_Negra_Estructura_de_Acero_Negro_Bristol",
    "alt": "Black ribbed leather armchair with wood arms in a loft.",
    "width": 736,
    "height": 736,
    "format": "jpg",
    "bytes": 79476,
    "category": "office",
    "placements": [
      "office-product",
      "accent-furniture"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 62,
    "publicId": "mk-s-OnKP7oGZbaY-unsplash",
    "alt": "Large grey L-shaped sofa with a live-edge wood coffee table.",
    "width": 3048,
    "height": 2541,
    "format": "jpg",
    "bytes": 1349544,
    "category": "living-room",
    "placements": [
      "hero-alternative",
      "living-room-editorial"
    ],
    "type": "lifestyle",
    "publicationStatus": "blocked-pending-licence-verification"
  },
  {
    "number": 64,
    "publicId": "sculptural_walnut_coffee_table",
    "alt": "Walnut oval coffee table with two round bases.",
    "width": 682,
    "height": 439,
    "format": "png",
    "bytes": 396703,
    "category": "living-room",
    "placements": [
      "living-room-product",
      "coffee-table-collection",
      "featured-product-candidate",
      "accent-furniture"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 65,
    "publicId": "Stunning_Coffee_Table_Centerpiece_Ideas_You_ll_Fall_in_Love_With",
    "alt": "Two fluted round coffee tables in a charcoal room.",
    "width": 736,
    "height": 1104,
    "format": "jpg",
    "bytes": 109186,
    "category": "living-room",
    "placements": [
      "living-room-editorial",
      "coffee-table-collection"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-source-and-rights-verification"
  },
  {
    "number": 67,
    "publicId": "Tufted_Swivel_Desk_Chair_for_a_Warm_Classic_Home_Office",
    "alt": "Tan leather tufted swivel desk chair in a warm office.",
    "width": 736,
    "height": 841,
    "format": "jpg",
    "bytes": 146281,
    "category": "office",
    "placements": [
      "office-product"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 69,
    "publicId": "Womens_Mens_and_Kids_Fashion_Furniture_Electricals_More",
    "alt": "Beige channel-tufted sofa with a floor lamp and wall art.",
    "width": 550,
    "height": 733,
    "format": "jpg",
    "bytes": 63796,
    "category": "living-room",
    "placements": [
      "living-room-product"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 70,
    "publicId": "upholstered_modern_dining_chairs",
    "alt": "Two beige upholstered dining chairs with wood legs.",
    "width": 648,
    "height": 558,
    "format": "png",
    "bytes": 330580,
    "category": "dining",
    "placements": [
      "dining-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 71,
    "publicId": "lost-voyager-86cqJsOSq3k-unsplash",
    "alt": "Beige modular sofa with a travertine side table.",
    "width": 3024,
    "height": 4032,
    "format": "jpg",
    "bytes": 1915864,
    "category": "living-room",
    "placements": [
      "mobile-hero",
      "living-room-editorial"
    ],
    "type": "lifestyle",
    "publicationStatus": "blocked-pending-licence-verification"
  },
  {
    "number": 73,
    "publicId": "walnut_6_seater_dining_set",
    "alt": "Walnut oval dining table with six cream chairs.",
    "width": 697,
    "height": 465,
    "format": "png",
    "bytes": 571249,
    "category": "dining",
    "placements": [
      "dining-product",
      "featured-product-candidate"
    ],
    "type": "product",
    "publicationStatus": "requires-verification"
  },
  {
    "number": 72,
    "publicId": "Screenshot_2026-12-20_191839",
    "alt": "Wide beige living room with a curved sofa, walnut table and arch niche.",
    "width": 1363,
    "height": 676,
    "format": "png",
    "bytes": 1367240,
    "category": "hero",
    "placements": [
      "hero",
      "living-room-editorial"
    ],
    "type": "lifestyle",
    "publicationStatus": "requires-source-verification"
  }
];
