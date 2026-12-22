import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { Router } from 'express';
import { mutateDb, readDb } from '../db/repository.ts';
import { authenticate, requireAdmin, signAuthToken, toSafeUser, type AuthenticatedRequest } from '../middleware/auth.ts';
import type { OrderStatus, PaymentStatus, ProductVariant } from '../types.ts';
import { emitOrderUpdate } from '../utils/events.ts';
import { isSafeMediaUrl, isValidEmail, isValidPhoneBD, sanitizePositiveNumber, sanitizeString, slugify } from '../utils/validators.ts';

const router = Router();
router.use(authenticate, requireAdmin);

const ROUTE_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(ROUTE_DIR, '..', '..');

export function resolveUploadDir(): string {
  const candidates = [
    path.join(ROOT_DIR, 'public', 'uploads'),
    path.join(os.tmpdir(), 'matir-swad-uploads'),
  ];
  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next writable directory
    }
  }
  return os.tmpdir();
}

const UPLOAD_DIR = resolveUploadDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, resolveUploadDir()),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const safeExt = allowed.includes(ext) ? ext : '.jpg';
    cb(null, `ms-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('শুধুমাত্র JPG, PNG অথবা WebP ছবি আপলোড করা যাবে।'));
    }
  },
});

router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'সঠিক কোনো ছবি আপলোড করা হয়নি।' });
  }
  const url = `/uploads/${req.file.filename}`;
  res.status(201).json({ url });
});

// Admin Account Settings (never exposes plaintext password or passwordHash)
router.get('/account', (req: AuthenticatedRequest, res) => {
  res.json({ account: toSafeUser(req.authUser!) });
});

router.put('/account', async (req: AuthenticatedRequest, res) => {
  const emailInput = typeof req.body?.email === 'string' ? sanitizeString(req.body.email, 120).toLowerCase() : '';
  const phoneInput = typeof req.body?.phone === 'string' ? sanitizeString(req.body.phone, 20) : undefined;
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : undefined;

  const currentAdmin = req.authUser!;
  const isChangingEmail = Boolean(emailInput) && emailInput !== currentAdmin.email.toLowerCase();
  const isChangingPassword = newPassword.length > 0;

  if (isChangingEmail && !isValidEmail(emailInput)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (phoneInput !== undefined && phoneInput.trim() !== '' && !isValidPhoneBD(phoneInput)) {
    return res.status(400).json({ error: 'Please enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX).' });
  }
  if (isChangingPassword) {
    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required to change your password.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }
    if (confirmPassword !== undefined && confirmPassword !== newPassword) {
      return res.status(400).json({ error: 'New password and confirmation do not match.' });
    }
  }
  if (isChangingEmail && !currentPassword) {
    return res.status(400).json({ error: 'Current password is required to change your login email.' });
  }

  if (isChangingEmail || isChangingPassword) {
    const matches = await bcrypt.compare(currentPassword, currentAdmin.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
  }

  const nextPasswordHash = isChangingPassword ? await bcrypt.hash(newPassword, 10) : undefined;

  try {
    const updatedUser = await mutateDb((db) => {
      const target = db.users.find((u) => u.id === currentAdmin.id);
      if (!target) throw new Error('NOT_FOUND');

      if (isChangingEmail) {
        const duplicate = db.users.some((u) => u.id !== target.id && u.email.toLowerCase() === emailInput);
        if (duplicate) throw new Error('EMAIL_EXISTS');
        target.email = emailInput;
      }
      if (phoneInput !== undefined) {
        target.phone = phoneInput.trim();
      }
      const now = new Date().toISOString();
      if (nextPasswordHash) {
        target.passwordHash = nextPasswordHash;
        target.passwordLastUpdatedAt = now;
      }
      target.updatedAt = now;
      return target;
    });

    const token = signAuthToken(updatedUser);
    res.json({
      token,
      user: toSafeUser(updatedUser),
      message: isChangingPassword
        ? 'Account settings and password updated successfully.'
        : 'Account settings updated successfully.',
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      return res.status(409).json({ error: 'That email address is already registered to another account.' });
    }
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      return res.status(404).json({ error: 'Admin account not found.' });
    }
    res.status(500).json({ error: 'Unable to update account settings.' });
  }
});

router.get('/dashboard', async (_req, res) => {
  const db = await readDb();
  const validOrders = db.orders.filter((o) => !['Cancelled', 'Refunded'].includes(o.orderStatus));
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.grandTotal, 0);
  const totalOrders = db.orders.length;
  const pendingOrders = db.orders.filter((o) => ['Pending', 'Confirmed', 'Processing'].includes(o.orderStatus)).length;
  const deliveredOrders = db.orders.filter((o) => o.orderStatus === 'Delivered').length;
  const totalCustomers = db.users.filter((u) => u.role === 'customer').length;
  const totalProducts = db.products.length;
  const pendingDeliveryApprovals = db.orders.filter(
    (o) => o.deliveryChargeStatus === 'Pending' && !['Cancelled', 'Refunded'].includes(o.orderStatus)
  ).length;

  const lowStockProducts = db.products.flatMap((p) =>
    p.variants
      .filter((v) => v.stock <= v.lowStockThreshold)
      .map((v) => ({
        productId: p.id,
        productName: p.name,
        variantId: v.id,
        weightLabel: v.weightLabel,
        sku: v.sku,
        stock: v.stock,
        threshold: v.lowStockThreshold,
      }))
  );

  const bestSellingProducts = [...db.products]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      name: p.name,
      categoryName: p.categoryName,
      soldCount: p.soldCount,
      minPrice: Math.min(...p.variants.map((v) => v.price)),
    }));

  // Monthly & Weekly analytics buckets
  const monthlyMap = new Map<string, { label: string; revenue: number; orders: number }>();
  const weeklyMap = new Map<string, { label: string; revenue: number; orders: number }>();

  const months: [string, string][] = [
    ['Jul', 'জুল'],
    ['Aug', 'আগ'],
    ['Sep', 'সেপ'],
    ['Oct', 'অক্টো'],
    ['Nov', 'নভে'],
    ['Dec', 'ডিসে'],
  ];
  months.forEach(([key, label]) => monthlyMap.set(key, { label, revenue: 0, orders: 0 }));

  const days: [string, string][] = [
    ['Sat', 'শনি'],
    ['Sun', 'রবি'],
    ['Mon', 'সোম'],
    ['Tue', 'মঙ্গল'],
    ['Wed', 'বুধ'],
    ['Thu', 'বৃহঃ'],
    ['Fri', 'শুক্র'],
  ];
  days.forEach(([key, label]) => weeklyMap.set(key, { label, revenue: 0, orders: 0 }));

  for (const ord of validOrders) {
    const dt = new Date(ord.createdAt);
    const mName = dt.toLocaleString('en-US', { month: 'short' });
    const dName = dt.toLocaleString('en-US', { weekday: 'short' });
    if (monthlyMap.has(mName)) {
      const entry = monthlyMap.get(mName)!;
      entry.revenue += ord.grandTotal;
      entry.orders += 1;
    }
    if (weeklyMap.has(dName)) {
      const entry = weeklyMap.get(dName)!;
      entry.revenue += ord.grandTotal;
      entry.orders += 1;
    }
  }

  res.json({
    metrics: {
      totalRevenue,
      totalOrders,
      pendingOrders,
      deliveredOrders,
      totalCustomers,
      totalProducts,
      lowStockCount: lowStockProducts.length,
      pendingDeliveryApprovals,
    },
    lowStockProducts,
    bestSellingProducts,
    recentOrders: db.orders.slice(0, 8),
    monthlySales: Array.from(monthlyMap.values()),
    weeklySales: Array.from(weeklyMap.values()),
  });
});

// Categories CRUD
router.get('/categories', async (_req, res) => {
  const db = await readDb();
  res.json({ categories: [...db.categories].sort((a, b) => a.displayOrder - b.displayOrder) });
});

router.post('/categories', async (req, res) => {
  const name = sanitizeString(req.body?.name, 80);
  const description = sanitizeString(req.body?.description, 300);
  const image = sanitizeString(req.body?.image, 300);
  if (!name) return res.status(400).json({ error: 'ক্যাটাগরির নাম দেওয়া আবশ্যক।' });
  if (image && !isSafeMediaUrl(image)) return res.status(400).json({ error: 'সঠিক ছবির লিংক দিন।' });

  const slug = slugify(name);
  try {
    const created = await mutateDb((db) => {
      if (db.categories.some((c) => c.slug === slug)) throw new Error('DUPLICATE');
      const cat = {
        id: `cat-${crypto.randomUUID()}`,
        name,
        slug,
        description,
        image: image || '/assets/media/honey-pour.jpg',
        displayOrder: db.categories.length + 1,
        isActive: req.body?.isActive !== false,
        createdAt: new Date().toISOString(),
      };
      db.categories.push(cat);
      return cat;
    });
    res.status(201).json({ category: created });
  } catch (err) {
    if (err instanceof Error && err.message === 'DUPLICATE') {
      return res.status(409).json({ error: 'এই নামে একটি ক্যাটাগরি আগেই তৈরি আছে।' });
    }
    res.status(500).json({ error: 'ক্যাটাগরি তৈরি করা যায়নি।' });
  }
});

router.put('/categories/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const name = sanitizeString(req.body?.name, 80);
  const description = sanitizeString(req.body?.description, 300);
  const image = sanitizeString(req.body?.image, 300);
  if (image && !isSafeMediaUrl(image)) return res.status(400).json({ error: 'সঠিক ছবির লিংক দিন।' });

  const updated = await mutateDb((db) => {
    const cat = db.categories.find((c) => c.id === id);
    if (!cat) return null;
    if (name) {
      cat.name = name;
      cat.slug = slugify(name);
    }
    if (description !== undefined) cat.description = description;
    if (image) cat.image = image;
    if (typeof req.body?.isActive === 'boolean') cat.isActive = req.body.isActive;
    if (req.body?.displayOrder !== undefined) cat.displayOrder = Number(req.body.displayOrder) || cat.displayOrder;
    // Cascade category name/slug updates to products
    db.products.forEach((p) => {
      if (p.categoryId === cat.id) {
        p.categoryName = cat.name;
        p.categorySlug = cat.slug;
      }
    });
    return cat;
  });

  if (!updated) return res.status(404).json({ error: 'ক্যাটাগরি খুঁজে পাওয়া যায়নি।' });
  res.json({ category: updated });
});

router.delete('/categories/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const ok = await mutateDb((db) => {
    const inUse = db.products.some((p) => p.categoryId === id);
    if (inUse) throw new Error('IN_USE');
    const prevLen = db.categories.length;
    db.categories = db.categories.filter((c) => c.id !== id);
    return db.categories.length < prevLen;
  }).catch((err) => {
    if (err instanceof Error && err.message === 'IN_USE') return 'IN_USE';
    return false;
  });

  if (ok === 'IN_USE') {
    return res.status(400).json({ error: 'যে ক্যাটাগরিতে পণ্য রয়েছে তা মুছে ফেলা যাবে না।' });
  }
  if (!ok) return res.status(404).json({ error: 'ক্যাটাগরি খুঁজে পাওয়া যায়নি।' });
  res.json({ deleted: true });
});

// Products CRUD
router.post('/products', async (req, res) => {
  const name = sanitizeString(req.body?.name, 140);
  const shortDescription = sanitizeString(req.body?.shortDescription, 280);
  const description = sanitizeString(req.body?.description, 2500);
  const categoryId = sanitizeString(req.body?.categoryId, 80);
  const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
  const images = rawImages.filter((url: unknown): url is string => typeof url === 'string' && isSafeMediaUrl(url));
  const rawVariants = Array.isArray(req.body?.variants) ? req.body.variants : [];

  if (!name || !shortDescription || !categoryId || rawVariants.length === 0) {
    return res.status(400).json({ error: 'পণ্যের নাম, সংক্ষিপ্ত বিবরণ, ক্যাটাগরি এবং অন্তত একটি ওজন ও মূল্য দেওয়া আবশ্যক।' });
  }

  const variants: ProductVariant[] = rawVariants.map((v: Record<string, unknown>, idx: number) => ({
    id: sanitizeString(v.id, 50) || `v-${crypto.randomBytes(4).toString('hex')}`,
    weightLabel: sanitizeString(v.weightLabel, 40) || `প্যাক ${idx + 1}`,
    grams: sanitizePositiveNumber(v.grams, 250),
    sku: sanitizeString(v.sku, 40) || `MS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    price: sanitizePositiveNumber(v.price, 100),
    originalPrice: Math.max(sanitizePositiveNumber(v.originalPrice, 100), sanitizePositiveNumber(v.price, 100)),
    stock: Math.round(sanitizePositiveNumber(v.stock, 0)),
    lowStockThreshold: Math.round(sanitizePositiveNumber(v.lowStockThreshold, 5)),
  }));

  try {
    const product = await mutateDb((db) => {
      const cat = db.categories.find((c) => c.id === categoryId);
      if (!cat) throw new Error('CATEGORY_NOT_FOUND');
      const baseSlug = slugify(name);
      const uniqueSlug = db.products.some((p) => p.slug === baseSlug)
        ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
        : baseSlug;
      const now = new Date().toISOString();
      const created = {
        id: `prod-${crypto.randomUUID()}`,
        name,
        slug: uniqueSlug,
        shortDescription,
        description: description || shortDescription,
        categoryId: cat.id,
        categoryName: cat.name,
        categorySlug: cat.slug,
        images: images.length > 0 ? images : ['/assets/media/honey-pour.jpg'],
        variants,
        ingredients: Array.isArray(req.body?.ingredients)
          ? req.body.ingredients.map((s: unknown) => sanitizeString(s, 100)).filter(Boolean)
          : ['১০০% বিশুদ্ধ ঘরোয়া উপাদান'],
        allergens: Array.isArray(req.body?.allergens)
          ? req.body.allergens.map((s: unknown) => sanitizeString(s, 100)).filter(Boolean)
          : ['নেই'],
        origin: sanitizeString(req.body?.origin, 120) || 'বাংলাদেশ',
        preparationMethod: sanitizeString(req.body?.preparationMethod, 200) || 'ছোট ব্যাচে ঘরোয়াভাবে প্রস্তুত',
        storageInstructions: sanitizeString(req.body?.storageInstructions, 250) || 'শুকনো ও ঠান্ডা স্থানে ঢাকনা বন্ধ করে সংরক্ষণ করুন।',
        shelfLife: sanitizeString(req.body?.shelfLife, 100) || '১২ মাস',
        nutrition: {
          servingSize: sanitizeString(req.body?.nutrition?.servingSize, 40) || '২৫ গ্রাম',
          calories: sanitizeString(req.body?.nutrition?.calories, 40) || '৯০ কিলোক্যালরি',
          protein: sanitizeString(req.body?.nutrition?.protein, 30) || '১ গ্রাম',
          carbs: sanitizeString(req.body?.nutrition?.carbs, 30) || '১২ গ্রাম',
          fat: sanitizeString(req.body?.nutrition?.fat, 30) || '৪ গ্রাম',
        },
        isFeatured: Boolean(req.body?.isFeatured),
        isBestSeller: Boolean(req.body?.isBestSeller),
        isNewArrival: req.body?.isNewArrival !== false,
        isTrending: Boolean(req.body?.isTrending),
        isOrganic: req.body?.isOrganic !== false,
        isGiftable: Boolean(req.body?.isGiftable),
        ratingAverage: 0,
        ratingCount: 0,
        soldCount: 0,
        frequentlyBoughtWith: [],
        tags: Array.isArray(req.body?.tags)
          ? req.body.tags.map((s: unknown) => sanitizeString(s, 40)).filter(Boolean)
          : [cat.name.toLowerCase()],
        createdAt: now,
        updatedAt: now,
      };
      db.products.unshift(created);
      return created;
    });
    res.status(201).json({ product });
  } catch (err) {
    if (err instanceof Error && err.message === 'CATEGORY_NOT_FOUND') {
      return res.status(400).json({ error: 'নির্বাচিত ক্যাটাগরি খুঁজে পাওয়া যায়নি।' });
    }
    res.status(500).json({ error: 'পণ্য যুক্ত করা যায়নি।' });
  }
});

router.put('/products/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  try {
    const product = await mutateDb((db) => {
      const target = db.products.find((p) => p.id === id);
      if (!target) return null;
      if (req.body?.name) target.name = sanitizeString(req.body.name, 140);
      if (req.body?.shortDescription) target.shortDescription = sanitizeString(req.body.shortDescription, 280);
      if (req.body?.description) target.description = sanitizeString(req.body.description, 2500);
      if (req.body?.categoryId) {
        const cat = db.categories.find((c) => c.id === req.body.categoryId);
        if (cat) {
          target.categoryId = cat.id;
          target.categoryName = cat.name;
          target.categorySlug = cat.slug;
        }
      }
      if (Array.isArray(req.body?.images)) {
        const safeImgs = req.body.images.filter((u: unknown): u is string => typeof u === 'string' && isSafeMediaUrl(u));
        if (safeImgs.length > 0) target.images = safeImgs;
      }
      if (Array.isArray(req.body?.variants) && req.body.variants.length > 0) {
        target.variants = req.body.variants.map((v: Record<string, unknown>, idx: number) => ({
          id: sanitizeString(v.id, 50) || `v-${crypto.randomBytes(4).toString('hex')}`,
          weightLabel: sanitizeString(v.weightLabel, 40) || `Pack ${idx + 1}`,
          grams: sanitizePositiveNumber(v.grams, 250),
          sku: sanitizeString(v.sku, 40) || `MS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          price: sanitizePositiveNumber(v.price, 100),
          originalPrice: Math.max(sanitizePositiveNumber(v.originalPrice, 100), sanitizePositiveNumber(v.price, 100)),
          stock: Math.round(sanitizePositiveNumber(v.stock, 0)),
          lowStockThreshold: Math.round(sanitizePositiveNumber(v.lowStockThreshold, 5)),
        }));
      }
      if (Array.isArray(req.body?.ingredients)) {
        target.ingredients = req.body.ingredients.map((s: unknown) => sanitizeString(s, 100)).filter(Boolean);
      }
      if (Array.isArray(req.body?.allergens)) {
        target.allergens = req.body.allergens.map((s: unknown) => sanitizeString(s, 100)).filter(Boolean);
      }
      if (req.body?.origin !== undefined) target.origin = sanitizeString(req.body.origin, 120);
      if (req.body?.storageInstructions !== undefined) target.storageInstructions = sanitizeString(req.body.storageInstructions, 250);
      if (req.body?.shelfLife !== undefined) target.shelfLife = sanitizeString(req.body.shelfLife, 100);
      if (typeof req.body?.isFeatured === 'boolean') target.isFeatured = req.body.isFeatured;
      if (typeof req.body?.isBestSeller === 'boolean') target.isBestSeller = req.body.isBestSeller;
      if (typeof req.body?.isNewArrival === 'boolean') target.isNewArrival = req.body.isNewArrival;
      if (typeof req.body?.isTrending === 'boolean') target.isTrending = req.body.isTrending;
      if (typeof req.body?.isOrganic === 'boolean') target.isOrganic = req.body.isOrganic;
      if (typeof req.body?.isGiftable === 'boolean') target.isGiftable = req.body.isGiftable;
      target.updatedAt = new Date().toISOString();
      return target;
    });
    if (!product) return res.status(404).json({ error: 'পণ্যটি খুঁজে পাওয়া যায়নি।' });
    res.json({ product });
  } catch {
    res.status(500).json({ error: 'পণ্য হালনাগাদ করা যায়নি।' });
  }
});

router.delete('/products/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const removed = await mutateDb((db) => {
    const prev = db.products.length;
    db.products = db.products.filter((p) => p.id !== id);
    return db.products.length < prev;
  });
  if (!removed) return res.status(404).json({ error: 'পণ্যটি খুঁজে পাওয়া যায়নি।' });
  res.json({ deleted: true });
});

router.post('/products/:id/answer/:qId', async (req: AuthenticatedRequest, res) => {
  const productId = sanitizeString(req.params.id, 80);
  const qId = sanitizeString(req.params.qId, 80);
  const answer = sanitizeString(req.body?.answer, 600);
  if (!answer) return res.status(400).json({ error: 'উত্তর লিখুন।' });

  const question = await mutateDb((db) => {
    const q = db.questions.find((item) => item.id === qId && item.productId === productId);
    if (!q) return null;
    q.answer = answer;
    q.answeredBy = req.authUser!.name;
    q.answeredAt = new Date().toISOString();
    return q;
  });
  if (!question) return res.status(404).json({ error: 'প্রশ্নটি খুঁজে পাওয়া যায়নি।' });
  res.json({ question });
});

// Orders Management
router.get('/orders', async (req, res) => {
  const db = await readDb();
  const status = sanitizeString(req.query.status, 40);
  const search = sanitizeString(req.query.search, 80).toLowerCase();
  let list = [...db.orders];
  if (status && status !== 'all') {
    list = list.filter((o) => o.orderStatus === status);
  }
  if (search) {
    list = list.filter((o) =>
      `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.customerEmail}`.toLowerCase().includes(search)
    );
  }
  res.json({ orders: list });
});

router.put('/orders/:id/status', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const orderStatus = sanitizeString(req.body?.orderStatus, 40) as OrderStatus;
  const note = sanitizeString(req.body?.note, 250);
  const validStatuses: OrderStatus[] = [
    'Pending',
    'Confirmed',
    'Processing',
    'Packed',
    'Shipped',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
    'Returned',
    'Refunded',
  ];
  if (!validStatuses.includes(orderStatus)) {
    return res.status(400).json({ error: 'অবৈধ অর্ডার স্ট্যাটাস।' });
  }

  const STATUS_BN: Record<OrderStatus, string> = {
    Pending: 'অপেক্ষমাণ',
    Confirmed: 'নিশ্চিতকৃত',
    Processing: 'প্রস্তুত হচ্ছে',
    Packed: 'প্যাকেটজাত সম্পন্ন',
    Shipped: 'কুরিয়ারে পাঠানো হয়েছে',
    'Out for Delivery': 'ডেলিভারির পথে',
    Delivered: 'ডেলিভারি সম্পন্ন',
    Cancelled: 'বাতিলকৃত',
    Returned: 'ফেরত এসেছে',
    Refunded: 'রিফান্ড সম্পন্ন',
  };

  const order = await mutateDb((db) => {
    const target = db.orders.find((o) => o.id === id);
    if (!target) return null;
    const now = new Date().toISOString();
    target.orderStatus = orderStatus;
    target.updatedAt = now;
    const labelBn = STATUS_BN[orderStatus] || orderStatus;
    target.timeline.push({
      status: orderStatus,
      note: note || `অর্ডারের অবস্থা পরিবর্তিত হয়েছে: ${labelBn}`,
      timestamp: now,
    });
    if (target.userId) {
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID()}`,
        userId: target.userId,
        title: `অর্ডার ${target.orderNumber}: ${labelBn}`,
        message: note || `আপনার অর্ডারের বর্তমান অবস্থা: ${labelBn}।`,
        type: 'order',
        isRead: false,
        link: `/orders/${target.id}`,
        createdAt: now,
      });
    }
    return target;
  });

  if (!order) return res.status(404).json({ error: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' });
  emitOrderUpdate(order);
  res.json({ order });
});

router.put('/orders/:id/payment', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const paymentStatus = sanitizeString(req.body?.paymentStatus, 30) as PaymentStatus;
  if (!['Pending', 'Paid', 'Failed', 'Refunded'].includes(paymentStatus)) {
    return res.status(400).json({ error: 'অবৈধ পেমেন্ট স্ট্যাটাস।' });
  }
  const order = await mutateDb((db) => {
    const target = db.orders.find((o) => o.id === id);
    if (!target) return null;
    target.paymentStatus = paymentStatus;
    target.updatedAt = new Date().toISOString();
    return target;
  });
  if (!order) return res.status(404).json({ error: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' });
  emitOrderUpdate(order);
  res.json({ order });
});

router.put('/orders/:id/delivery-charge', async (req: AuthenticatedRequest, res) => {
  const id = sanitizeString(req.params.id, 80);
  const rawAction = sanitizeString(req.body?.status || req.body?.action, 20).toLowerCase();
  const decision: 'Approved' | 'Rejected' | null =
    rawAction === 'approved' || rawAction === 'approve'
      ? 'Approved'
      : rawAction === 'rejected' || rawAction === 'reject'
      ? 'Rejected'
      : null;

  if (!decision) {
    return res.status(400).json({ error: 'Status must be Approved or Rejected.' });
  }

  const order = await mutateDb((db) => {
    const target = db.orders.find((o) => o.id === id);
    if (!target) return null;
    const now = new Date().toISOString();
    target.deliveryChargeStatus = decision;
    target.updatedAt = now;

    if (decision === 'Approved') {
      target.deliveryChargeApprovedAt = now;
      target.deliveryChargeApprovedBy = req.authUser!.name;
      target.timeline.push({
        status: target.orderStatus,
        note: `Delivery charge payment (${target.deliveryChargePaymentMethod || 'bKash/Nagad'}, TrxID: ${target.deliveryChargeTransactionId || '—'}) approved — Delivery Successful`,
        timestamp: now,
      });
      if (target.userId) {
        db.notifications.unshift({
          id: `notif-${crypto.randomUUID()}`,
          userId: target.userId,
          title: `অর্ডার ${target.orderNumber}: Delivery Successful`,
          message: `আপনার অগ্রিম ডেলিভারি চার্জ (${target.deliveryChargeAmount || target.shippingFee}৳) যাচাই ও অনুমোদিত হয়েছে। স্ট্যাটাস: Delivery Successful।`,
          type: 'order',
          isRead: false,
          link: `/orders/${target.id}`,
          createdAt: now,
        });
      }
    } else {
      target.deliveryChargeApprovedAt = undefined;
      target.timeline.push({
        status: target.orderStatus,
        note: 'Delivery charge payment could not be verified — Delivery Pending',
        timestamp: now,
      });
      if (target.userId) {
        db.notifications.unshift({
          id: `notif-${crypto.randomUUID()}`,
          userId: target.userId,
          title: `অর্ডার ${target.orderNumber}: Delivery Pending`,
          message: 'আপনার অগ্রিম ডেলিভারি চার্জ পেমেন্টটি যাচাই করা যায়নি। অনুগ্রহ করে অর্ডার ট্র্যাকিং পেজ থেকে সঠিক TrxID পুনরায় জমা দিন।',
          type: 'order',
          isRead: false,
          link: `/orders/${target.id}`,
          createdAt: now,
        });
      }
    }
    return target;
  });

  if (!order) return res.status(404).json({ error: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' });
  emitOrderUpdate(order);
  res.json({ order });
});

router.put('/orders/:id/refund', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const decision = sanitizeString(req.body?.status, 30) as 'Approved' | 'Rejected';
  if (!['Approved', 'Rejected'].includes(decision)) {
    return res.status(400).json({ error: 'সিদ্ধান্ত অবশ্যই Approved বা Rejected হতে হবে।' });
  }
  const order = await mutateDb((db) => {
    const target = db.orders.find((o) => o.id === id);
    if (!target || !target.refundRequest) return null;
    const now = new Date().toISOString();
    target.refundRequest.status = decision;
    if (decision === 'Approved') {
      target.orderStatus = 'Refunded';
      target.paymentStatus = 'Refunded';
      target.timeline.push({ status: 'Refunded', note: 'অ্যাডমিন কর্তৃক রিফান্ড অনুমোদিত হয়েছে', timestamp: now });
    }
    target.updatedAt = now;
    return target;
  });
  if (!order) return res.status(404).json({ error: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' });
  emitOrderUpdate(order);
  res.json({ order });
});

// Customers Management
router.get('/customers', async (req, res) => {
  const db = await readDb();
  const search = sanitizeString(req.query.search, 80).toLowerCase();
  const customers = db.users
    .filter((u) => u.role === 'customer')
    .filter((u) => !search || `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(search))
    .map((u) => {
      const userOrders = db.orders.filter((o) => o.userId === u.id || o.customerEmail === u.email);
      return {
        ...toSafeUser(u),
        orderCount: userOrders.length,
        totalSpent: userOrders
          .filter((o) => o.orderStatus !== 'Cancelled')
          .reduce((s, o) => s + o.grandTotal, 0),
      };
    });
  res.json({ customers });
});

router.put('/customers/:id/toggle-block', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const updated = await mutateDb((db) => {
    const user = db.users.find((u) => u.id === id && u.role === 'customer');
    if (!user) return null;
    user.isBlocked = !user.isBlocked;
    user.updatedAt = new Date().toISOString();
    return toSafeUser(user);
  });
  if (!updated) return res.status(404).json({ error: 'ক্রেতা খুঁজে পাওয়া যায়নি।' });
  res.json({ customer: updated });
});

// Inventory & Batch Management
router.get('/inventory', async (_req, res) => {
  const db = await readDb();
  const items = db.products.flatMap((p) =>
    p.variants.map((v) => ({
      productId: p.id,
      productName: p.name,
      categoryName: p.categoryName,
      variantId: v.id,
      weightLabel: v.weightLabel,
      sku: v.sku,
      price: v.price,
      stock: v.stock,
      lowStockThreshold: v.lowStockThreshold,
      isLowStock: v.stock <= v.lowStockThreshold,
    }))
  );
  res.json({
    items,
    batches: db.batches,
    logs: db.inventoryLogs.slice(0, 60),
  });
});

router.post('/inventory/adjust', async (req: AuthenticatedRequest, res) => {
  const productId = sanitizeString(req.body?.productId, 80);
  const variantId = sanitizeString(req.body?.variantId, 80);
  const type = sanitizeString(req.body?.type, 30) as 'stock_in' | 'stock_out' | 'adjustment';
  const quantity = Math.round(Number(req.body?.quantity) || 0);
  const reason = sanitizeString(req.body?.reason, 200) || 'অ্যাডমিন কর্তৃক স্টক হালনাগাদ';

  if (!productId || !variantId || !['stock_in', 'stock_out', 'adjustment'].includes(type)) {
    return res.status(400).json({ error: 'সঠিক পণ্য, প্যাক ও পরিবর্তনের ধরন দিন।' });
  }

  const result = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === productId);
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!product || !variant) return null;
    const prev = variant.stock;
    let next = prev;
    if (type === 'stock_in') next = prev + Math.abs(quantity);
    else if (type === 'stock_out') next = Math.max(0, prev - Math.abs(quantity));
    else next = Math.max(0, quantity);

    variant.stock = next;
    product.updatedAt = new Date().toISOString();

    const log = {
      id: `inv-${crypto.randomUUID()}`,
      productId: product.id,
      productName: product.name,
      variantId: variant.id,
      variantLabel: variant.weightLabel,
      type,
      quantityChange: next - prev,
      previousStock: prev,
      newStock: next,
      reason,
      actorId: req.authUser!.id,
      createdAt: new Date().toISOString(),
    };
    db.inventoryLogs.unshift(log);
    return { variant, log };
  });

  if (!result) return res.status(404).json({ error: 'পণ্যের প্যাক খুঁজে পাওয়া যায়নি।' });
  res.json(result);
});

router.post('/batches', async (req: AuthenticatedRequest, res) => {
  const productId = sanitizeString(req.body?.productId, 80);
  const variantId = sanitizeString(req.body?.variantId, 80);
  const batchNumber = sanitizeString(req.body?.batchNumber, 40);
  const productionDate = sanitizeString(req.body?.productionDate, 20);
  const expiryDate = sanitizeString(req.body?.expiryDate, 20);
  const quantity = Math.round(sanitizePositiveNumber(req.body?.quantity, 0));
  const notes = sanitizeString(req.body?.notes, 200);

  if (!productId || !variantId || !batchNumber || !productionDate || !expiryDate || quantity < 1) {
    return res.status(400).json({ error: 'ব্যাচের সব তথ্য এবং সঠিক পরিমাণ দেওয়া আবশ্যক।' });
  }

  const batch = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === productId);
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!product || !variant) return null;
    const now = new Date().toISOString();
    const prev = variant.stock;
    variant.stock += quantity;

    const record = {
      id: `batch-${crypto.randomUUID()}`,
      productId: product.id,
      productName: product.name,
      variantId: variant.id,
      variantLabel: variant.weightLabel,
      batchNumber,
      productionDate,
      expiryDate,
      initialQuantity: quantity,
      remainingQuantity: quantity,
      notes,
      createdAt: now,
    };
    db.batches.unshift(record);
    db.inventoryLogs.unshift({
      id: `inv-${crypto.randomUUID()}`,
      productId: product.id,
      productName: product.name,
      variantId: variant.id,
      variantLabel: variant.weightLabel,
      type: 'stock_in',
      quantityChange: quantity,
      previousStock: prev,
      newStock: variant.stock,
      reason: `ব্যাচ ${batchNumber} স্টকে যুক্ত হয়েছে`,
      batchNumber,
      actorId: req.authUser!.id,
      createdAt: now,
    });
    return record;
  });

  if (!batch) return res.status(404).json({ error: 'পণ্যের প্যাক খুঁজে পাওয়া যায়নি।' });
  res.status(201).json({ batch });
});

// Coupons CRUD
router.get('/coupons', async (_req, res) => {
  const db = await readDb();
  res.json({ coupons: db.coupons });
});

router.post('/coupons', async (req, res) => {
  const code = sanitizeString(req.body?.code, 40).toUpperCase();
  const description = sanitizeString(req.body?.description, 200);
  const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = sanitizePositiveNumber(req.body?.discountValue, 10);
  const minPurchaseAmount = sanitizePositiveNumber(req.body?.minPurchaseAmount, 0);
  const maxDiscountAmount = req.body?.maxDiscountAmount ? sanitizePositiveNumber(req.body.maxDiscountAmount, 0) : undefined;
  const usageLimit = Math.max(1, Math.round(sanitizePositiveNumber(req.body?.usageLimit, 100)));
  const expiresAt = sanitizeString(req.body?.expiresAt, 40) || '2027-12-31T23:59:59.000Z';

  if (!code || discountValue <= 0) {
    return res.status(400).json({ error: 'কুপন কোড ও সঠিক ছাড়ের পরিমাণ দেওয়া আবশ্যক।' });
  }

  try {
    const coupon = await mutateDb((db) => {
      if (db.coupons.some((c) => c.code === code)) throw new Error('DUPLICATE');
      const item = {
        id: `coup-${crypto.randomUUID()}`,
        code,
        description,
        discountType: discountType as 'fixed' | 'percentage',
        discountValue,
        minPurchaseAmount,
        maxDiscountAmount,
        usageLimit,
        usedCount: 0,
        applicableCategoryIds: Array.isArray(req.body?.applicableCategoryIds) ? req.body.applicableCategoryIds : [],
        applicableProductIds: Array.isArray(req.body?.applicableProductIds) ? req.body.applicableProductIds : [],
        expiresAt,
        isActive: req.body?.isActive !== false,
        createdAt: new Date().toISOString(),
      };
      db.coupons.unshift(item);
      return item;
    });
    res.status(201).json({ coupon });
  } catch (err) {
    if (err instanceof Error && err.message === 'DUPLICATE') {
      return res.status(409).json({ error: 'এই কোডে একটি কুপন আগেই তৈরি আছে।' });
    }
    res.status(500).json({ error: 'কুপন তৈরি করা যায়নি।' });
  }
});

router.put('/coupons/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const coupon = await mutateDb((db) => {
    const target = db.coupons.find((c) => c.id === id);
    if (!target) return null;
    if (typeof req.body?.isActive === 'boolean') target.isActive = req.body.isActive;
    if (req.body?.description !== undefined) target.description = sanitizeString(req.body.description, 200);
    if (req.body?.discountValue !== undefined) target.discountValue = sanitizePositiveNumber(req.body.discountValue, target.discountValue);
    if (req.body?.minPurchaseAmount !== undefined) target.minPurchaseAmount = sanitizePositiveNumber(req.body.minPurchaseAmount, target.minPurchaseAmount);
    return target;
  });
  if (!coupon) return res.status(404).json({ error: 'কুপন খুঁজে পাওয়া যায়নি।' });
  res.json({ coupon });
});

router.delete('/coupons/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const removed = await mutateDb((db) => {
    const prev = db.coupons.length;
    db.coupons = db.coupons.filter((c) => c.id !== id);
    return db.coupons.length < prev;
  });
  if (!removed) return res.status(404).json({ error: 'কুপন খুঁজে পাওয়া যায়নি।' });
  res.json({ deleted: true });
});

// Content, Banners, Settings, Messages, Subscribers
router.get('/content', async (_req, res) => {
  const db = await readDb();
  res.json({
    banners: db.banners,
    settings: db.settings,
    messages: db.contactMessages,
    subscribers: db.subscribers,
    questions: db.questions,
  });
});

router.post('/banners', async (req, res) => {
  const title = sanitizeString(req.body?.title, 180);
  const subtitle = sanitizeString(req.body?.subtitle, 300);
  const ctaLabel = sanitizeString(req.body?.ctaLabel, 40) || 'এখনই দেখুন';
  const ctaLink = sanitizeString(req.body?.ctaLink, 120) || '/shop';
  const placement = ['hero', 'announcement', 'seasonal'].includes(req.body?.placement)
    ? req.body.placement
    : 'seasonal';
  const image = sanitizeString(req.body?.image, 300);
  if (!title) return res.status(400).json({ error: 'ব্যানারের শিরোনাম দেওয়া আবশ্যক।' });

  const banner = await mutateDb((db) => {
    const item = {
      id: `ban-${crypto.randomUUID()}`,
      title,
      subtitle,
      ctaLabel,
      ctaLink,
      image: image && isSafeMediaUrl(image) ? image : '',
      placement: placement as 'hero' | 'announcement' | 'seasonal',
      isActive: req.body?.isActive !== false,
      displayOrder: db.banners.length + 1,
    };
    db.banners.push(item);
    return item;
  });
  res.status(201).json({ banner });
});

router.put('/banners/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const banner = await mutateDb((db) => {
    const target = db.banners.find((b) => b.id === id);
    if (!target) return null;
    if (req.body?.title !== undefined) target.title = sanitizeString(req.body.title, 180);
    if (req.body?.subtitle !== undefined) target.subtitle = sanitizeString(req.body.subtitle, 300);
    if (req.body?.ctaLabel !== undefined) target.ctaLabel = sanitizeString(req.body.ctaLabel, 40);
    if (req.body?.ctaLink !== undefined) target.ctaLink = sanitizeString(req.body.ctaLink, 120);
    if (typeof req.body?.isActive === 'boolean') target.isActive = req.body.isActive;
    if (req.body?.image && isSafeMediaUrl(req.body.image)) target.image = req.body.image;
    return target;
  });
  if (!banner) return res.status(404).json({ error: 'ব্যানার খুঁজে পাওয়া যায়নি।' });
  res.json({ banner });
});

router.delete('/banners/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const removed = await mutateDb((db) => {
    const prev = db.banners.length;
    db.banners = db.banners.filter((b) => b.id !== id);
    return db.banners.length < prev;
  });
  if (!removed) return res.status(404).json({ error: 'ব্যানার খুঁজে পাওয়া যায়নি।' });
  res.json({ deleted: true });
});

router.put('/settings', async (req, res) => {
  const updated = await mutateDb((db) => {
    const s = db.settings;
    if (req.body?.storeName) s.storeName = sanitizeString(req.body.storeName, 80);
    if (req.body?.tagline !== undefined) s.tagline = sanitizeString(req.body.tagline, 120);
    if (req.body?.supportEmail) s.supportEmail = sanitizeString(req.body.supportEmail, 120);
    if (req.body?.supportPhone) s.supportPhone = sanitizeString(req.body.supportPhone, 30);
    if (req.body?.whatsappNumber) s.whatsappNumber = sanitizeString(req.body.whatsappNumber, 30);
    if (req.body?.kitchenAddress) s.kitchenAddress = sanitizeString(req.body.kitchenAddress, 200);
    if (req.body?.freeShippingThreshold !== undefined) {
      s.freeShippingThreshold = sanitizePositiveNumber(req.body.freeShippingThreshold, s.freeShippingThreshold);
    }
    if (req.body?.minimumOrderAmount !== undefined) {
      s.minimumOrderAmount = sanitizePositiveNumber(req.body.minimumOrderAmount, s.minimumOrderAmount);
    }
    if (req.body?.taxRatePercent !== undefined) {
      s.taxRatePercent = Math.min(30, sanitizePositiveNumber(req.body.taxRatePercent, 0));
    }
    if (req.body?.aboutStory !== undefined) s.aboutStory = sanitizeString(req.body.aboutStory, 1500);
    if (req.body?.returnPolicy !== undefined) s.returnPolicy = sanitizeString(req.body.returnPolicy, 1000);
    if (Array.isArray(req.body?.deliveryZones)) {
      s.deliveryZones = req.body.deliveryZones.map((z: Record<string, unknown>) => ({
        id: sanitizeString(z.id, 40) || `zone-${crypto.randomBytes(3).toString('hex')}`,
        name: sanitizeString(z.name, 80),
        description: sanitizeString(z.description, 160),
        fee: sanitizePositiveNumber(z.fee, 60),
        estimatedDays: sanitizeString(z.estimatedDays, 40) || '২-৩ দিন',
      }));
    }
    if (req.body?.socialLinks) {
      s.socialLinks = {
        facebook: sanitizeString(req.body.socialLinks.facebook, 200),
        instagram: sanitizeString(req.body.socialLinks.instagram, 200),
        youtube: sanitizeString(req.body.socialLinks.youtube, 200),
      };
    }
    if (req.body?.paymentMethodsEnabled && typeof req.body.paymentMethodsEnabled === 'object') {
      const pm = req.body.paymentMethodsEnabled as Record<string, unknown>;
      const current = s.paymentMethodsEnabled || {
        COD: true,
        bKash: false,
        Nagad: false,
        SSLCommerz: false,
      };
      const nextPM = {
        COD: typeof pm.COD === 'boolean' ? pm.COD : current.COD,
        bKash: typeof pm.bKash === 'boolean' ? pm.bKash : current.bKash,
        Nagad: typeof pm.Nagad === 'boolean' ? pm.Nagad : current.Nagad,
        SSLCommerz: typeof pm.SSLCommerz === 'boolean' ? pm.SSLCommerz : current.SSLCommerz,
      };
      if (!nextPM.COD && !nextPM.bKash && !nextPM.Nagad && !nextPM.SSLCommerz) {
        nextPM.COD = true;
      }
      s.paymentMethodsEnabled = nextPM;
    }
    if (req.body?.bkashNumber !== undefined) {
      s.bkashNumber = sanitizeString(req.body.bkashNumber, 20);
    }
    if (req.body?.nagadNumber !== undefined) {
      s.nagadNumber = sanitizeString(req.body.nagadNumber, 20);
    }
    if (req.body?.deliveryPaymentNumber !== undefined) {
      s.deliveryPaymentNumber = sanitizeString(req.body.deliveryPaymentNumber, 20);
    }
    s.updatedAt = new Date().toISOString();
    return s;
  });
  res.json({ settings: updated });
});

router.put('/messages/:id', async (req, res) => {
  const id = sanitizeString(req.params.id, 80);
  const status = ['new', 'in_progress', 'resolved'].includes(req.body?.status) ? req.body.status : 'resolved';
  const adminReply = sanitizeString(req.body?.adminReply, 800);
  const message = await mutateDb((db) => {
    const target = db.contactMessages.find((m) => m.id === id);
    if (!target) return null;
    target.status = status;
    if (adminReply) target.adminReply = adminReply;
    return target;
  });
  if (!message) return res.status(404).json({ error: 'বার্তাটি খুঁজে পাওয়া যায়নি।' });
  res.json({ message });
});

export default router;
