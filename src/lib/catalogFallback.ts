import { createInitialDatabase } from '../../server/db/seedData.ts';
import type {
  Banner,
  Category,
  Product,
  ProductBatch,
  ProductQuestion,
  Review,
  StoreSettings,
} from '../types';

export interface BootstrapPayload {
  categories: Category[];
  banners: Banner[];
  settings: StoreSettings;
  featuredProducts: Product[];
  bestSellers: Product[];
  newArrivals: Product[];
  trendingProducts: Product[];
  verifiedReviews: Review[];
}

export interface ProductQueryParams {
  search?: string;
  category?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
  minRating?: string | number;
  inStock?: boolean;
  onSale?: boolean;
  flag?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export function getFallbackBootstrap(): BootstrapPayload {
  const seed = createInitialDatabase();
  const categories = [...seed.categories]
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const banners = [...seed.banners]
    .filter((b) => b.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return {
    categories,
    banners,
    settings: seed.settings,
    featuredProducts: seed.products.filter((p) => p.isFeatured),
    bestSellers: seed.products.filter((p) => p.isBestSeller),
    newArrivals: seed.products.filter((p) => p.isNewArrival),
    trendingProducts: seed.products.filter((p) => p.isTrending),
    verifiedReviews: seed.reviews.slice(0, 6),
  };
}

export function queryFallbackProducts(params: ProductQueryParams = {}): {
  products: Product[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
} {
  const seed = createInitialDatabase();
  const search = (params.search || '').trim().toLowerCase();
  const category = (params.category || '').trim().toLowerCase();
  const minPrice = Number(params.minPrice) || 0;
  const maxPrice = Number(params.maxPrice) > 0 ? Number(params.maxPrice) : 1000000;
  const minRating = Number(params.minRating) || 0;
  const inStockOnly = Boolean(params.inStock);
  const onSaleOnly = Boolean(params.onSale);
  const flag = (params.flag || '').trim();
  const sort = (params.sort || 'popular').trim();
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 12));

  let filtered = seed.products.filter((p) => {
    if (category && category !== 'all') {
      if (p.categorySlug.toLowerCase() !== category && p.categoryId.toLowerCase() !== category) {
        return false;
      }
    }
    if (search) {
      const haystack =
        `${p.name} ${p.shortDescription} ${p.categoryName} ${p.tags.join(' ')} ${p.ingredients.join(' ')}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    const basePrice = Math.min(...p.variants.map((v) => v.price));
    if (basePrice < minPrice || basePrice > maxPrice) return false;
    if (minRating > 0 && p.ratingAverage < minRating) return false;
    if (inStockOnly && !p.variants.some((v) => v.stock > 0)) return false;
    if (onSaleOnly && !p.variants.some((v) => v.originalPrice > v.price)) return false;
    if (flag === 'featured' && !p.isFeatured) return false;
    if (flag === 'bestseller' && !p.isBestSeller) return false;
    if (flag === 'new' && !p.isNewArrival) return false;
    if (flag === 'trending' && !p.isTrending) return false;
    if (flag === 'organic' && !p.isOrganic) return false;
    if (flag === 'giftable' && !p.isGiftable) return false;
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    const priceA = Math.min(...a.variants.map((v) => v.price));
    const priceB = Math.min(...b.variants.map((v) => v.price));
    switch (sort) {
      case 'price_asc':
        return priceA - priceB;
      case 'price_desc':
        return priceB - priceA;
      case 'newest':
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case 'rating':
        return b.ratingAverage - a.ratingAverage;
      case 'popular':
      default:
        return b.soldCount - a.soldCount;
    }
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return {
    products: items,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasMore: page < totalPages,
    },
  };
}

export function getFallbackSuggestions(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const seed = createInitialDatabase();
  return seed.products
    .filter((p) => `${p.name} ${p.categoryName} ${p.tags.join(' ')}`.toLowerCase().includes(q))
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryName: p.categoryName,
      image: p.images[0] || '',
      minPrice: Math.min(...p.variants.map((v) => v.price)),
    }));
}

export function getFallbackProductDetail(slugOrId: string): {
  product: Product;
  reviews: Review[];
  questions: ProductQuestion[];
  batches: ProductBatch[];
  frequentlyBoughtTogether: Product[];
  relatedProducts: Product[];
} | null {
  const seed = createInitialDatabase();
  const key = slugOrId.trim();
  const product = seed.products.find((p) => p.slug === key || p.id === key);
  if (!product) return null;

  return {
    product,
    reviews: seed.reviews.filter((r) => r.productId === product.id),
    questions: seed.questions.filter((q) => q.productId === product.id),
    batches: seed.batches.filter((b) => b.productId === product.id && b.remainingQuantity > 0),
    frequentlyBoughtTogether: seed.products.filter((p) =>
      product.frequentlyBoughtWith.includes(p.id)
    ),
    relatedProducts: seed.products
      .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.isBestSeller))
      .slice(0, 4),
  };
}
