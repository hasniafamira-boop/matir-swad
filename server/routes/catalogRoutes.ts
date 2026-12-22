import crypto from 'crypto';
import { Router } from 'express';
import { mutateDb, readDb } from '../db/repository.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import { isValidEmail, sanitizePositiveNumber, sanitizeString } from '../utils/validators.ts';

const router = Router();

router.get('/bootstrap', async (_req, res) => {
  const db = await readDb();
  const categories = [...db.categories]
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const banners = [...db.banners]
    .filter((b) => b.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  res.json({
    categories,
    banners,
    settings: db.settings,
    featuredProducts: db.products.filter((p) => p.isFeatured),
    bestSellers: db.products.filter((p) => p.isBestSeller),
    newArrivals: db.products.filter((p) => p.isNewArrival),
    trendingProducts: db.products.filter((p) => p.isTrending),
    verifiedReviews: db.reviews.slice(0, 6),
  });
});

router.get('/categories', async (_req, res) => {
  const db = await readDb();
  const categories = [...db.categories]
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  res.json({ categories });
});

router.get('/products', async (req, res) => {
  const db = await readDb();
  const search = sanitizeString(req.query.search, 120).toLowerCase();
  const category = sanitizeString(req.query.category, 80).toLowerCase();
  const minPrice = sanitizePositiveNumber(req.query.minPrice, 0);
  const maxPrice = sanitizePositiveNumber(req.query.maxPrice, 1000000);
  const minRating = sanitizePositiveNumber(req.query.minRating, 0);
  const inStockOnly = req.query.inStock === 'true';
  const onSaleOnly = req.query.onSale === 'true';
  const flag = sanitizeString(req.query.flag, 40);
  const sort = sanitizeString(req.query.sort, 40) || 'popular';
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

  let filtered = db.products.filter((p) => {
    if (category && category !== 'all') {
      if (p.categorySlug.toLowerCase() !== category && p.categoryId !== category) {
        return false;
      }
    }
    if (search) {
      const haystack = `${p.name} ${p.shortDescription} ${p.categoryName} ${p.tags.join(' ')} ${p.ingredients.join(' ')}`.toLowerCase();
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

  res.json({
    products: items,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasMore: page < totalPages,
    },
  });
});

router.get('/products/suggestions', async (req, res) => {
  const q = sanitizeString(req.query.q, 80).toLowerCase();
  if (!q) return res.json({ suggestions: [] });
  const db = await readDb();
  const suggestions = db.products
    .filter((p) => `${p.name} ${p.categoryName} ${p.tags.join(' ')}`.toLowerCase().includes(q))
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryName: p.categoryName,
      image: p.images[0],
      minPrice: Math.min(...p.variants.map((v) => v.price)),
    }));
  res.json({ suggestions });
});

router.get('/products/:slugOrId', async (req, res) => {
  const key = sanitizeString(req.params.slugOrId, 120);
  const db = await readDb();
  const product = db.products.find((p) => p.slug === key || p.id === key);
  if (!product) {
    return res.status(404).json({ error: 'পণ্যটি খুঁজে পাওয়া যায়নি।' });
  }

  const reviews = db.reviews
    .filter((r) => r.productId === product.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const questions = db.questions
    .filter((q) => q.productId === product.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const batches = db.batches.filter(
    (b) => b.productId === product.id && b.remainingQuantity > 0
  );
  const frequentlyBoughtTogether = db.products.filter((p) =>
    product.frequentlyBoughtWith.includes(p.id)
  );
  const relatedProducts = db.products
    .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.isBestSeller))
    .slice(0, 4);

  res.json({
    product,
    reviews,
    questions,
    batches,
    frequentlyBoughtTogether,
    relatedProducts,
  });
});

router.post('/products/:id/reviews', authenticate, async (req: AuthenticatedRequest, res) => {
  const productId = sanitizeString(req.params.id, 80);
  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating) || 5)));
  const title = sanitizeString(req.body?.title, 100);
  const comment = sanitizeString(req.body?.comment, 800);

  if (!title || !comment) {
    return res.status(400).json({ error: 'অনুগ্রহ করে রিভিউর শিরোনাম ও মন্তব্য লিখুন।' });
  }

  try {
    const review = await mutateDb((db) => {
      const product = db.products.find((p) => p.id === productId);
      if (!product) throw new Error('NOT_FOUND');

      const hasPurchased = db.orders.some(
        (o) =>
          o.userId === req.authUser!.id &&
          o.orderStatus !== 'Cancelled' &&
          o.items.some((i) => i.productId === productId)
      );

      const newReview = {
        id: `rev-${crypto.randomUUID()}`,
        productId,
        userId: req.authUser!.id,
        userName: req.authUser!.name,
        rating,
        title,
        comment,
        verifiedPurchase: hasPurchased,
        createdAt: new Date().toISOString(),
      };
      db.reviews.unshift(newReview);

      const productReviews = db.reviews.filter((r) => r.productId === productId);
      const sum = productReviews.reduce((acc, r) => acc + r.rating, 0);
      product.ratingCount = productReviews.length;
      product.ratingAverage = Number((sum / productReviews.length).toFixed(1));
      return newReview;
    });

    res.status(201).json({ review });
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      return res.status(404).json({ error: 'পণ্যটি খুঁজে পাওয়া যায়নি।' });
    }
    res.status(500).json({ error: 'রিভিউ সংরক্ষণ করা যায়নি।' });
  }
});

router.post('/products/:id/questions', authenticate, async (req: AuthenticatedRequest, res) => {
  const productId = sanitizeString(req.params.id, 80);
  const questionText = sanitizeString(req.body?.question, 500);
  if (!questionText) {
    return res.status(400).json({ error: 'অনুগ্রহ করে আগে আপনার প্রশ্নটি লিখুন।' });
  }

  try {
    const question = await mutateDb((db) => {
      const product = db.products.find((p) => p.id === productId);
      if (!product) throw new Error('NOT_FOUND');
      const item = {
        id: `q-${crypto.randomUUID()}`,
        productId,
        userId: req.authUser!.id,
        userName: req.authUser!.name,
        question: questionText,
        createdAt: new Date().toISOString(),
      };
      db.questions.unshift(item);
      return item;
    });
    res.status(201).json({ question });
  } catch {
    res.status(404).json({ error: 'পণ্যটি খুঁজে পাওয়া যায়নি।' });
  }
});

router.get('/reviews/my', authenticate, async (req: AuthenticatedRequest, res) => {
  const db = await readDb();
  const reviews = db.reviews
    .filter((r) => r.userId === req.authUser!.id)
    .map((r) => {
      const product = db.products.find((p) => p.id === r.productId);
      return {
        ...r,
        productName: product?.name || 'পণ্য',
        productSlug: product?.slug || '',
      };
    });
  res.json({ reviews });
});

router.post('/newsletter', async (req, res) => {
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।' });
  }

  await mutateDb((db) => {
    if (!db.subscribers.some((s) => s.email === email)) {
      db.subscribers.unshift({
        id: `sub-${crypto.randomUUID()}`,
        email,
        createdAt: new Date().toISOString(),
      });
    }
  });

  res.status(201).json({ message: 'ধন্যবাদ! আমাদের নতুন ব্যাচের খবরাখবর তালিকায় যুক্ত হয়েছেন।' });
});

router.post('/contact', async (req, res) => {
  const name = sanitizeString(req.body?.name, 80);
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const phone = sanitizeString(req.body?.phone, 20);
  const subject = sanitizeString(req.body?.subject, 120);
  const inquiryType = sanitizeString(req.body?.inquiryType, 30) as
    | 'general'
    | 'bulk_order'
    | 'order_support'
    | 'corporate_gift';
  const orderNumber = sanitizeString(req.body?.orderNumber, 30);
  const message = sanitizeString(req.body?.message, 1500);

  if (!name || !isValidEmail(email) || !subject || !message) {
    return res.status(400).json({ error: 'অনুগ্রহ করে নাম, সঠিক ইমেইল, বিষয় ও বার্তা লিখুন।' });
  }

  const saved = await mutateDb((db) => {
    const entry = {
      id: `msg-${crypto.randomUUID()}`,
      name,
      email,
      phone,
      subject,
      inquiryType: ['general', 'bulk_order', 'order_support', 'corporate_gift'].includes(inquiryType)
        ? inquiryType
        : ('general' as const),
      orderNumber: orderNumber || undefined,
      message,
      status: 'new' as const,
      createdAt: new Date().toISOString(),
    };
    db.contactMessages.unshift(entry);
    return entry;
  });

  res.status(201).json({
    message: 'আপনার বার্তাটি সফলভাবে পৌঁছেছে। আমাদের সহায়তা টিম দ্রুত যোগাযোগ করবে।',
    ticketId: saved.id,
  });
});

export default router;
