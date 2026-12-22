import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { createInitialDatabase } from './seedData.ts';
import { MongooseModels } from '../models/mongooseModels.ts';
import type { DatabaseSnapshot } from '../types.ts';

const REPO_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(REPO_DIR, '..', '..');
const PRIMARY_DATA_FILE = path.join(ROOT_DIR, 'data', 'matir-swad-db.json');
const TMP_DATA_FILE = path.join(os.tmpdir(), 'matir-swad-data', 'matir-swad-db.json');

let mongoConnected = false;
let cache: DatabaseSnapshot | null = null;
let lockPromise: Promise<void> = Promise.resolve();

function isStaleSeedImage(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes('wikimedia.org') ||
    url.startsWith('/src/assets/images/') ||
    url.startsWith('/assets/aistudio/') ||
    url === '/assets/hero_honey_cover.jpg' ||
    url === '/assets/hero_green_cover.jpg'
  );
}

function ensureCatalogPopulated(snapshot: DatabaseSnapshot): boolean {
  const seed = createInitialDatabase();
  let changed = false;

  if (!Array.isArray(snapshot.categories) || snapshot.categories.length === 0) {
    snapshot.categories = clone(seed.categories);
    changed = true;
  }
  if (!Array.isArray(snapshot.products) || snapshot.products.length === 0) {
    snapshot.products = clone(seed.products);
    changed = true;
  }
  if (!Array.isArray(snapshot.banners) || snapshot.banners.length === 0) {
    snapshot.banners = clone(seed.banners);
    changed = true;
  }
  if (!Array.isArray(snapshot.coupons) || snapshot.coupons.length === 0) {
    snapshot.coupons = clone(seed.coupons);
    changed = true;
  }
  if (!Array.isArray(snapshot.batches) || snapshot.batches.length === 0) {
    snapshot.batches = clone(seed.batches);
    changed = true;
  }
  if (!snapshot.settings || !snapshot.settings.storeName) {
    snapshot.settings = clone(seed.settings);
    changed = true;
  } else {
    const zones = snapshot.settings.deliveryZones;
    const hasLegacySuburb =
      Array.isArray(zones) && zones.some((z) => z.id === 'zone-suburb' || z.name === 'ঢাকা মেট্রো');
    if (!Array.isArray(zones) || zones.length === 0 || hasLegacySuburb) {
      snapshot.settings.deliveryZones = clone(seed.settings.deliveryZones);
      changed = true;
    }
    if (!snapshot.settings.paymentMethodsEnabled) {
      snapshot.settings.paymentMethodsEnabled = clone(seed.settings.paymentMethodsEnabled);
      changed = true;
    }
    if (!snapshot.settings.bkashNumber) {
      snapshot.settings.bkashNumber = seed.settings.bkashNumber;
      changed = true;
    }
    if (!snapshot.settings.nagadNumber) {
      snapshot.settings.nagadNumber = seed.settings.nagadNumber;
      changed = true;
    }
    if (!snapshot.settings.deliveryPaymentNumber) {
      snapshot.settings.deliveryPaymentNumber =
        snapshot.settings.bkashNumber || snapshot.settings.nagadNumber || seed.settings.deliveryPaymentNumber;
      changed = true;
    }
  }
  return changed;
}

function reconcileSeedMedia(snapshot: DatabaseSnapshot): boolean {
  const seed = createInitialDatabase();
  const seedCats = new Map(seed.categories.map((c) => [c.id, c.image]));
  const seedProds = new Map(seed.products.map((p) => [p.id, p.images]));
  const seedBanners = new Map(seed.banners.map((b) => [b.id, b.image]));
  let changed = false;

  for (const cat of snapshot.categories) {
    const target = seedCats.get(cat.id);
    if (target && (!cat.image || isStaleSeedImage(cat.image)) && cat.image !== target) {
      cat.image = target;
      changed = true;
    }
  }
  for (const prod of snapshot.products) {
    const target = seedProds.get(prod.id);
    if (target && (prod.images.length === 0 || prod.images.some(isStaleSeedImage))) {
      prod.images = [...target];
      changed = true;
    }
  }
  for (const ban of snapshot.banners) {
    const target = seedBanners.get(ban.id);
    if (target !== undefined && isStaleSeedImage(ban.image) && ban.image !== target) {
      ban.image = target;
      changed = true;
    }
  }
  return changed;
}

function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

async function persistLocal(snapshot: DatabaseSnapshot): Promise<void> {
  const payload = JSON.stringify(snapshot, null, 2);
  for (const targetFile of [PRIMARY_DATA_FILE, TMP_DATA_FILE]) {
    try {
      const dir = path.dirname(targetFile);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${targetFile}.tmp`;
      await fs.promises.writeFile(tmpPath, payload, 'utf-8');
      await fs.promises.rename(tmpPath, targetFile);
      return;
    } catch {
      // Try next writable location (e.g. os.tmpdir in read-only containers)
    }
  }
  console.warn('Local disk persistence unavailable; continuing with in-memory store.');
}

async function syncMongoFromSnapshot(snapshot: DatabaseSnapshot): Promise<void> {
  if (!mongoConnected) return;
  try {
    await Promise.all([
      MongooseModels.StoreSetting.findOneAndUpdate(
        { id: snapshot.settings.id },
        snapshot.settings,
        { upsert: true, new: true }
      ),
    ]);
  } catch (err) {
    console.error('MongoDB sync warning:', err instanceof Error ? err.message : err);
  }
}

export async function initDatabase(): Promise<{ mode: 'mongodb' | 'persistent-local' }> {
  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      mongoose.set('bufferCommands', false);
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 4000,
        connectTimeoutMS: 4000,
      });
      mongoConnected = true;
      const [catCount, prodCount] = await Promise.all([
        MongooseModels.Category.countDocuments(),
        MongooseModels.Product.countDocuments(),
      ]);
      if (catCount === 0 && prodCount === 0) {
        const seed = createInitialDatabase();
        await Promise.all([
          MongooseModels.Category.insertMany(seed.categories),
          MongooseModels.Product.insertMany(seed.products),
          MongooseModels.ProductBatch.insertMany(seed.batches),
          MongooseModels.InventoryLog.insertMany(seed.inventoryLogs),
          MongooseModels.Order.insertMany(seed.orders),
          MongooseModels.Review.insertMany(seed.reviews),
          MongooseModels.ProductQuestion.insertMany(seed.questions),
          MongooseModels.Coupon.insertMany(seed.coupons),
          MongooseModels.Banner.insertMany(seed.banners),
          MongooseModels.StoreSetting.create(seed.settings),
        ]);
      }
      const [
        users,
        categories,
        products,
        batches,
        inventoryLogs,
        orders,
        carts,
        wishlists,
        reviews,
        questions,
        coupons,
        banners,
        settingsDoc,
        notifications,
        contactMessages,
        subscribers,
      ] = await Promise.all([
        MongooseModels.User.find().lean(),
        MongooseModels.Category.find().lean(),
        MongooseModels.Product.find().lean(),
        MongooseModels.ProductBatch.find().lean(),
        MongooseModels.InventoryLog.find().lean(),
        MongooseModels.Order.find().lean(),
        MongooseModels.Cart.find().lean(),
        MongooseModels.Wishlist.find().lean(),
        MongooseModels.Review.find().lean(),
        MongooseModels.ProductQuestion.find().lean(),
        MongooseModels.Coupon.find().lean(),
        MongooseModels.Banner.find().lean(),
        MongooseModels.StoreSetting.findOne({ id: 'store-default' }).lean(),
        MongooseModels.Notification.find().lean(),
        MongooseModels.ContactMessage.find().lean(),
        MongooseModels.NewsletterSubscriber.find().lean(),
      ]);

      const seed = createInitialDatabase();
      cache = {
        users: users as unknown as DatabaseSnapshot['users'],
        categories: categories as unknown as DatabaseSnapshot['categories'],
        products: products as unknown as DatabaseSnapshot['products'],
        batches: batches as unknown as DatabaseSnapshot['batches'],
        inventoryLogs: inventoryLogs as unknown as DatabaseSnapshot['inventoryLogs'],
        orders: orders as unknown as DatabaseSnapshot['orders'],
        carts: carts as unknown as DatabaseSnapshot['carts'],
        wishlists: wishlists as unknown as DatabaseSnapshot['wishlists'],
        reviews: reviews as unknown as DatabaseSnapshot['reviews'],
        questions: questions as unknown as DatabaseSnapshot['questions'],
        coupons: coupons as unknown as DatabaseSnapshot['coupons'],
        banners: banners as unknown as DatabaseSnapshot['banners'],
        settings: (settingsDoc as unknown as DatabaseSnapshot['settings']) || seed.settings,
        notifications: notifications as unknown as DatabaseSnapshot['notifications'],
        contactMessages: contactMessages as unknown as DatabaseSnapshot['contactMessages'],
        subscribers: subscribers as unknown as DatabaseSnapshot['subscribers'],
      };
      const backfilled = ensureCatalogPopulated(cache);
      const mediaUpdated = reconcileSeedMedia(cache);
      if (backfilled || mediaUpdated) {
        await syncAllCollectionsToMongo(cache);
      }
      console.log('Database connected: MongoDB via Mongoose');
      return { mode: 'mongodb' };
    } catch (err) {
      console.warn(
        'MongoDB connection failed, falling back to local persistent store:',
        err instanceof Error ? err.message : err
      );
      mongoConnected = false;
    }
  }

  const existingFile = [TMP_DATA_FILE, PRIMARY_DATA_FILE].find((f) => fs.existsSync(f));
  const sourceFile = fs.existsSync(PRIMARY_DATA_FILE) ? PRIMARY_DATA_FILE : existingFile;
  if (sourceFile) {
    try {
      const raw = await fs.promises.readFile(sourceFile, 'utf-8');
      cache = JSON.parse(raw) as DatabaseSnapshot;
      const backfilled = ensureCatalogPopulated(cache);
      const mediaUpdated = reconcileSeedMedia(cache);
      if (backfilled || mediaUpdated) {
        await persistLocal(cache);
      }
    } catch {
      cache = createInitialDatabase();
      await persistLocal(cache);
    }
  } else {
    cache = createInitialDatabase();
    await persistLocal(cache);
  }
  return { mode: 'persistent-local' };
}

export function isMongoMode(): boolean {
  return mongoConnected;
}

export async function readDb(): Promise<DatabaseSnapshot> {
  if (!cache) {
    await initDatabase();
  }
  return clone(cache!);
}

export async function mutateDb<T>(
  mutator: (db: DatabaseSnapshot) => Promise<T> | T
): Promise<T> {
  const prevLock = lockPromise;
  let releaseLock!: () => void;
  lockPromise = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });

  await prevLock;
  try {
    if (!cache) {
      await initDatabase();
    }
    const working = clone(cache!);
    const result = await mutator(working);
    cache = working;

    if (mongoConnected) {
      await syncAllCollectionsToMongo(working);
    } else {
      await persistLocal(working);
    }
    return result;
  } finally {
    releaseLock();
  }
}

async function syncAllCollectionsToMongo(snapshot: DatabaseSnapshot): Promise<void> {
  if (!mongoConnected) return;
  try {
    const ops: Promise<unknown>[] = [
      syncCollection(MongooseModels.User, snapshot.users, 'id'),
      syncCollection(MongooseModels.Category, snapshot.categories, 'id'),
      syncCollection(MongooseModels.Product, snapshot.products, 'id'),
      syncCollection(MongooseModels.ProductBatch, snapshot.batches, 'id'),
      syncCollection(MongooseModels.InventoryLog, snapshot.inventoryLogs, 'id'),
      syncCollection(MongooseModels.Order, snapshot.orders, 'id'),
      syncCollection(MongooseModels.Cart, snapshot.carts, 'userId'),
      syncCollection(MongooseModels.Wishlist, snapshot.wishlists, 'userId'),
      syncCollection(MongooseModels.Review, snapshot.reviews, 'id'),
      syncCollection(MongooseModels.ProductQuestion, snapshot.questions, 'id'),
      syncCollection(MongooseModels.Coupon, snapshot.coupons, 'id'),
      syncCollection(MongooseModels.Banner, snapshot.banners, 'id'),
      syncCollection(MongooseModels.Notification, snapshot.notifications, 'id'),
      syncCollection(MongooseModels.ContactMessage, snapshot.contactMessages, 'id'),
      syncCollection(MongooseModels.NewsletterSubscriber, snapshot.subscribers, 'id'),
      syncMongoFromSnapshot(snapshot),
    ];
    await Promise.all(ops);
  } catch (err) {
    console.error('MongoDB persistence error:', err instanceof Error ? err.message : err);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function syncCollection(model: any, items: any[], keyField: string): Promise<void> {
  const keys = items.map((item) => item[keyField]);
  await model.deleteMany({ [keyField]: { $nin: keys } });
  if (items.length === 0) return;
  await model.bulkWrite(
    items.map((item) => ({
      updateOne: {
        filter: { [keyField]: item[keyField] },
        update: { $set: item },
        upsert: true,
      },
    }))
  );
}
