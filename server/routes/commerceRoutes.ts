import crypto from 'crypto';
import { Router } from 'express';
import { mutateDb, readDb } from '../db/repository.ts';
import { authenticate, optionalAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import type {
  CartItemRecord,
  CouponRecord,
  DatabaseSnapshot,
  OrderItemRecord,
  OrderRecord,
  PaymentMethod,
} from '../types.ts';
import { emitOrderUpdate, subscribeOrderUpdate } from '../utils/events.ts';
import { isValidEmail, isValidPhoneBD, sanitizeString } from '../utils/validators.ts';

const router = Router();

function computeCouponDiscount(
  coupon: CouponRecord,
  resolvedItems: { productId: string; categoryId: string; lineTotal: number }[],
  subtotal: number
): { valid: boolean; discount: number; message: string } {
  if (!coupon.isActive) {
    return { valid: false, discount: 0, message: 'এই কুপন কোডটি বর্তমানে চালু নেই।' };
  }
  if (new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discount: 0, message: 'এই কুপন কোডটির মেয়াদ শেষ হয়ে গেছে।' };
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discount: 0, message: 'এই কুপন কোডের ব্যবহারের সীমা শেষ হয়ে গেছে।' };
  }
  if (subtotal < coupon.minPurchaseAmount) {
    return {
      valid: false,
      discount: 0,
      message: `${coupon.code} কুপন ব্যবহারের জন্য ন্যূনতম ৳${coupon.minPurchaseAmount} টাকার অর্ডার করতে হবে।`,
    };
  }

  let eligibleTotal = subtotal;
  if (coupon.applicableCategoryIds.length > 0 || coupon.applicableProductIds.length > 0) {
    eligibleTotal = resolvedItems
      .filter(
        (item) =>
          coupon.applicableCategoryIds.includes(item.categoryId) ||
          coupon.applicableProductIds.includes(item.productId)
      )
      .reduce((sum, item) => sum + item.lineTotal, 0);
    if (eligibleTotal <= 0) {
      return {
        valid: false,
        discount: 0,
        message: 'আপনার কার্টের বর্তমান পণ্যগুলোর জন্য এই কুপন প্রযোজ্য নয়।',
      };
    }
  }

  let discount =
    coupon.discountType === 'percentage'
      ? Math.round((eligibleTotal * coupon.discountValue) / 100)
      : Math.round(coupon.discountValue);

  if (coupon.maxDiscountAmount && discount > coupon.maxDiscountAmount) {
    discount = coupon.maxDiscountAmount;
  }
  discount = Math.min(discount, eligibleTotal);
  return { valid: true, discount, message: `${coupon.code} কুপন প্রয়োগ হয়েছে (ছাড় ৳${discount})।` };
}

function resolveCartForClient(db: DatabaseSnapshot, items: CartItemRecord[]) {
  return items
    .map((item) => {
      const product = db.products.find((p) => p.id === item.productId);
      if (!product) return null;
      const variant = product.variants.find((v) => v.id === item.variantId) || product.variants[0];
      if (!variant) return null;
      return {
        productId: product.id,
        productName: product.name,
        slug: product.slug,
        image: product.images[0] || '',
        categoryId: product.categoryId,
        categoryName: product.categoryName,
        variantId: variant.id,
        weightLabel: variant.weightLabel,
        sku: variant.sku,
        unitPrice: variant.price,
        originalUnitPrice: variant.originalPrice,
        stock: variant.stock,
        quantity: Math.max(1, Math.min(item.quantity, Math.max(1, variant.stock))),
      };
    })
    .filter(Boolean);
}

router.get('/cart', authenticate, async (req: AuthenticatedRequest, res) => {
  const db = await readDb();
  const cart = db.carts.find((c) => c.userId === req.authUser!.id);
  const resolved = resolveCartForClient(db, cart?.items || []);
  res.json({ items: resolved });
});

router.post('/cart/sync', authenticate, async (req: AuthenticatedRequest, res) => {
  const incoming = Array.isArray(req.body?.items) ? req.body.items : [];
  const cleanItems: CartItemRecord[] = incoming
    .filter(
      (i: unknown): i is { productId: string; variantId: string; quantity: number } =>
        typeof i === 'object' &&
        i !== null &&
        typeof (i as { productId?: unknown }).productId === 'string' &&
        typeof (i as { variantId?: unknown }).variantId === 'string'
    )
    .map((i: { productId: string; variantId: string; quantity: number }) => ({
      productId: sanitizeString(i.productId, 80),
      variantId: sanitizeString(i.variantId, 80),
      quantity: Math.max(1, Math.min(50, Math.round(Number(i.quantity) || 1))),
    }));

  const resolved = await mutateDb((db) => {
    let cart = db.carts.find((c) => c.userId === req.authUser!.id);
    if (!cart) {
      cart = { userId: req.authUser!.id, items: [], updatedAt: new Date().toISOString() };
      db.carts.push(cart);
    }
    cart.items = cleanItems;
    cart.updatedAt = new Date().toISOString();
    return resolveCartForClient(db, cart.items);
  });

  res.json({ items: resolved });
});

router.get('/wishlist', authenticate, async (req: AuthenticatedRequest, res) => {
  const db = await readDb();
  const wishlist = db.wishlists.find((w) => w.userId === req.authUser!.id);
  const productIds = wishlist?.productIds || [];
  const products = db.products.filter((p) => productIds.includes(p.id));
  res.json({ productIds, products });
});

router.post('/wishlist/toggle', authenticate, async (req: AuthenticatedRequest, res) => {
  const productId = sanitizeString(req.body?.productId, 80);
  if (!productId) {
    return res.status(400).json({ error: 'পণ্যের আইডি দেওয়া আবশ্যক।' });
  }

  const result = await mutateDb((db) => {
    const exists = db.products.some((p) => p.id === productId);
    if (!exists) throw new Error('NOT_FOUND');
    let wl = db.wishlists.find((w) => w.userId === req.authUser!.id);
    if (!wl) {
      wl = { userId: req.authUser!.id, productIds: [], updatedAt: new Date().toISOString() };
      db.wishlists.push(wl);
    }
    const idx = wl.productIds.indexOf(productId);
    let added = false;
    if (idx >= 0) {
      wl.productIds.splice(idx, 1);
    } else {
      wl.productIds.push(productId);
      added = true;
    }
    wl.updatedAt = new Date().toISOString();
    return { added, productIds: wl.productIds };
  });

  res.json(result);
});

router.post('/coupons/validate', async (req, res) => {
  const code = sanitizeString(req.body?.code, 40).toUpperCase();
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!code) {
    return res.status(400).json({ error: 'অনুগ্রহ করে কুপন কোড লিখুন।' });
  }

  const db = await readDb();
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === code);
  if (!coupon) {
    return res.status(404).json({ error: 'এই কুপন কোডটি পাওয়া যায়নি।' });
  }

  let subtotal = 0;
  const resolvedItems: { productId: string; categoryId: string; lineTotal: number }[] = [];
  for (const raw of rawItems) {
    const product = db.products.find((p) => p.id === raw?.productId);
    const variant = product?.variants.find((v) => v.id === raw?.variantId);
    if (product && variant) {
      const qty = Math.max(1, Math.round(Number(raw.quantity) || 1));
      const lineTotal = variant.price * qty;
      subtotal += lineTotal;
      resolvedItems.push({ productId: product.id, categoryId: product.categoryId, lineTotal });
    }
  }

  const check = computeCouponDiscount(coupon, resolvedItems, subtotal);
  if (!check.valid) {
    return res.status(400).json({ error: check.message });
  }

  res.json({
    code: coupon.code,
    discount: check.discount,
    description: coupon.description,
    message: check.message,
  });
});

router.post('/orders', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const customerName = sanitizeString(req.body?.customerName, 80);
  const customerEmail = sanitizeString(req.body?.customerEmail, 120).toLowerCase();
  const customerPhone = sanitizeString(req.body?.customerPhone, 20);
  const shippingAddress = {
    street: sanitizeString(req.body?.shippingAddress?.street, 200),
    area: sanitizeString(req.body?.shippingAddress?.area, 80),
    city: sanitizeString(req.body?.shippingAddress?.city, 60),
    district: sanitizeString(req.body?.shippingAddress?.district, 60),
    postalCode: sanitizeString(req.body?.shippingAddress?.postalCode, 15) || '1000',
  };
  const deliveryZoneId = sanitizeString(req.body?.deliveryZoneId, 50);
  const paymentMethod = sanitizeString(req.body?.paymentMethod, 30) as PaymentMethod;
  const couponCode = sanitizeString(req.body?.couponCode, 40).toUpperCase();
  const specialPackaging = Boolean(req.body?.specialPackaging);
  const giftMessage = sanitizeString(req.body?.giftMessage, 250);
  const useLoyaltyPoints = Boolean(req.body?.useLoyaltyPoints);
  const paymentSenderPhone = sanitizeString(req.body?.paymentSenderPhone, 20);
  const paymentTransactionId = sanitizeString(req.body?.paymentTransactionId, 50).toUpperCase();
  const deliveryChargePaymentMethodRaw = sanitizeString(req.body?.deliveryChargePaymentMethod, 20);
  const deliveryChargePaymentMethod: 'bKash' | 'Nagad' =
    deliveryChargePaymentMethodRaw === 'Nagad' ? 'Nagad' : 'bKash';
  const deliveryChargeSenderPhone = sanitizeString(req.body?.deliveryChargeSenderPhone, 20);
  const deliveryChargeTransactionId = sanitizeString(req.body?.deliveryChargeTransactionId, 50).toUpperCase();
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!customerName || !isValidEmail(customerEmail) || !isValidPhoneBD(customerPhone)) {
    return res.status(400).json({ error: 'অনুগ্রহ করে ক্রেতার নাম, সঠিক ইমেইল ও বাংলাদেশি মোবাইল নম্বর দিন।' });
  }
  if (!shippingAddress.street || !shippingAddress.city || !shippingAddress.district) {
    return res.status(400).json({ error: 'সম্পূর্ণ ডেলিভারি ঠিকানা, বিভাগ ও জেলা নির্বাচন করুন।' });
  }
  if (rawItems.length === 0) {
    return res.status(400).json({ error: 'আপনার কার্টটি খালি রয়েছে।' });
  }

  const allowedPaymentMethods: PaymentMethod[] = ['COD', 'bKash', 'Nagad', 'SSLCommerz', 'Card'];
  if (!allowedPaymentMethods.includes(paymentMethod)) {
    return res.status(400).json({ error: 'নির্বাচিত পেমেন্ট মাধ্যমটি গ্রহণযোগ্য নয়।' });
  }

  const precheckDb = await readDb();
  const enabledMethods = precheckDb.settings.paymentMethodsEnabled || {
    COD: true,
    bKash: false,
    Nagad: false,
    SSLCommerz: false,
  };
  if (paymentMethod === 'COD' && !enabledMethods.COD) {
    return res.status(400).json({
      error: 'ক্যাশ অন ডেলিভারি বর্তমানে বন্ধ রয়েছে। অনুগ্রহ করে অন্য সক্রিয় পেমেন্ট মাধ্যম বেছে নিন।',
    });
  }
  if (paymentMethod === 'bKash' && !enabledMethods.bKash) {
    return res.status(400).json({
      error: 'বিকাশ পেমেন্ট বর্তমানে বন্ধ রয়েছে। অনুগ্রহ করে ক্যাশ অন ডেলিভারি বেছে নিন।',
    });
  }
  if (paymentMethod === 'Nagad' && !enabledMethods.Nagad) {
    return res.status(400).json({
      error: 'নগদ পেমেন্ট বর্তমানে বন্ধ রয়েছে। অনুগ্রহ করে ক্যাশ অন ডেলিভারি বেছে নিন।',
    });
  }
  if ((paymentMethod === 'SSLCommerz' || paymentMethod === 'Card') && !enabledMethods.SSLCommerz) {
    return res.status(400).json({
      error: 'অনলাইন কার্ড / SSLCommerz পেমেন্ট বর্তমানে বন্ধ রয়েছে। অনুগ্রহ করে ক্যাশ অন ডেলিভারি বেছে নিন।',
    });
  }

  const isManualBkash =
    paymentMethod === 'bKash' && !process.env.BKASH_APP_KEY?.trim() && Boolean(precheckDb.settings.bkashNumber?.trim());
  const isManualNagad =
    paymentMethod === 'Nagad' && !process.env.NAGAD_MERCHANT_ID?.trim() && Boolean(precheckDb.settings.nagadNumber?.trim());

  if (paymentMethod === 'bKash' && !process.env.BKASH_APP_KEY?.trim() && !isManualBkash) {
    return res.status(400).json({
      error: 'অনলাইন বিকাশ মার্চেন্ট গেটওয়ে এখনো সক্রিয় করা হয়নি। অনুগ্রহ করে ক্যাশ অন ডেলিভারি বেছে নিন।',
    });
  }
  if (paymentMethod === 'Nagad' && !process.env.NAGAD_MERCHANT_ID?.trim() && !isManualNagad) {
    return res.status(400).json({
      error: 'অনলাইন নগদ মার্চেন্ট গেটওয়ে এখনো সক্রিয় করা হয়নি। অনুগ্রহ করে ক্যাশ অন ডেলিভারি বেছে নিন।',
    });
  }
  if (isManualBkash || isManualNagad) {
    if (!isValidPhoneBD(paymentSenderPhone) || paymentTransactionId.length < 4) {
      return res.status(400).json({
        error: `${paymentMethod === 'bKash' ? 'বিকাশ' : 'নগদ'} পেমেন্টের জন্য আপনার প্রেরক মোবাইল নম্বর এবং সঠিক ট্রানজেকশন আইডি (TrxID) লিখুন।`,
      });
    }
  }
  if ((paymentMethod === 'SSLCommerz' || paymentMethod === 'Card') && !process.env.SSLCOMMERZ_STORE_ID?.trim()) {
    return res.status(400).json({
      error: 'অনলাইন কার্ড / SSLCommerz গেটওয়ে এখনো সক্রিয় করা হয়নি। অনুগ্রহ করে ক্যাশ অন ডেলিভারি বেছে নিন।',
    });
  }

  try {
    const createdOrder = await mutateDb((db) => {
      const zone =
        db.settings.deliveryZones.find((z) => z.id === deliveryZoneId) ||
        db.settings.deliveryZones[0];
      if (!zone) {
        throw new Error('INVALID_ZONE');
      }

      const orderItems: OrderItemRecord[] = [];
      const itemCategories: { productId: string; categoryId: string; lineTotal: number }[] = [];
      let subtotal = 0;
      let productSavings = 0;

      // Aggregate quantities by productId + variantId to avoid duplicate-line overselling
      const aggregated = new Map<string, { productId: string; variantId: string; quantity: number }>();
      for (const raw of rawItems) {
        const pid = sanitizeString(raw?.productId, 80);
        const vid = sanitizeString(raw?.variantId, 80);
        const qty = Math.round(Number(raw?.quantity) || 0);
        if (!pid || !vid || qty < 1 || qty > 50) {
          throw new Error('INVALID_ITEM');
        }
        const key = `${pid}::${vid}`;
        const existing = aggregated.get(key);
        if (existing) {
          existing.quantity += qty;
        } else {
          aggregated.set(key, { productId: pid, variantId: vid, quantity: qty });
        }
      }

      // First pass: verify stock atomically before mutating anything
      for (const reqItem of aggregated.values()) {
        const product = db.products.find((p) => p.id === reqItem.productId);
        if (!product) throw new Error(`PRODUCT_NOT_FOUND:${reqItem.productId}`);
        const variant = product.variants.find((v) => v.id === reqItem.variantId);
        if (!variant) throw new Error(`VARIANT_NOT_FOUND:${reqItem.variantId}`);
        if (variant.stock < reqItem.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${product.name} (${variant.weightLabel}) বর্তমানে মাত্র ${variant.stock}টি স্টকে আছে।`);
        }
      }

      const now = new Date().toISOString();

      // Second pass: deduct stock, batches, build server-priced line items
      for (const reqItem of aggregated.values()) {
        const product = db.products.find((p) => p.id === reqItem.productId)!;
        const variant = product.variants.find((v) => v.id === reqItem.variantId)!;
        const prevStock = variant.stock;
        variant.stock -= reqItem.quantity;
        product.soldCount += reqItem.quantity;
        product.updatedAt = now;

        // Deduct from earliest-expiring active batch if present
        let remainingToDeduct = reqItem.quantity;
        const matchingBatches = db.batches
          .filter((b) => b.productId === product.id && b.variantId === variant.id && b.remainingQuantity > 0)
          .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
        let batchRef: string | undefined;
        for (const batch of matchingBatches) {
          if (remainingToDeduct <= 0) break;
          const take = Math.min(batch.remainingQuantity, remainingToDeduct);
          batch.remainingQuantity -= take;
          remainingToDeduct -= take;
          batchRef = batchRef || batch.batchNumber;
        }

        db.inventoryLogs.unshift({
          id: `inv-${crypto.randomUUID()}`,
          productId: product.id,
          productName: product.name,
          variantId: variant.id,
          variantLabel: variant.weightLabel,
          type: 'order_deduct',
          quantityChange: -reqItem.quantity,
          previousStock: prevStock,
          newStock: variant.stock,
          reason: 'ক্রেতার অর্ডার থেকে স্টক বাদ দেওয়া হয়েছে',
          batchNumber: batchRef,
          actorId: req.authUser?.id,
          createdAt: now,
        });

        const lineTotal = variant.price * reqItem.quantity;
        const savings = Math.max(0, variant.originalPrice - variant.price) * reqItem.quantity;
        subtotal += lineTotal;
        productSavings += savings;

        orderItems.push({
          productId: product.id,
          productName: product.name,
          slug: product.slug,
          image: product.images[0] || '',
          variantId: variant.id,
          weightLabel: variant.weightLabel,
          sku: variant.sku,
          quantity: reqItem.quantity,
          unitPrice: variant.price,
          originalUnitPrice: variant.originalPrice,
          lineTotal,
        });
        itemCategories.push({ productId: product.id, categoryId: product.categoryId, lineTotal });
      }

      if (subtotal < db.settings.minimumOrderAmount) {
        throw new Error(`MIN_ORDER:ন্যূনতম ৳${db.settings.minimumOrderAmount} টাকার পণ্য অর্ডার করতে হবে।`);
      }

      let couponDiscount = 0;
      let appliedCouponCode: string | undefined;
      if (couponCode) {
        const coupon = db.coupons.find((c) => c.code.toUpperCase() === couponCode);
        if (!coupon) {
          throw new Error('COUPON_ERROR:কুপন কোডটি সঠিক নয়।');
        }
        const check = computeCouponDiscount(coupon, itemCategories, subtotal);
        if (!check.valid) {
          throw new Error(`COUPON_ERROR:${check.message}`);
        }
        couponDiscount = check.discount;
        appliedCouponCode = coupon.code;
        coupon.usedCount += 1;
      }

      let loyaltyPointsUsed = 0;
      let loyaltyDiscount = 0;
      const authUserRecord = req.authUser
        ? db.users.find((u) => u.id === req.authUser!.id)
        : undefined;

      if (useLoyaltyPoints && authUserRecord && authUserRecord.loyaltyPoints > 0) {
        const maxRedeemable = Math.floor((subtotal - couponDiscount) * 0.2);
        loyaltyPointsUsed = Math.min(authUserRecord.loyaltyPoints, maxRedeemable);
        loyaltyDiscount = loyaltyPointsUsed;
        authUserRecord.loyaltyPoints -= loyaltyPointsUsed;
      }

      const discountedSubtotal = Math.max(0, subtotal - couponDiscount - loyaltyDiscount);
      const shippingFee =
        discountedSubtotal >= db.settings.freeShippingThreshold ? 0 : zone.fee;
      const taxAmount = Math.round((discountedSubtotal * (db.settings.taxRatePercent || 0)) / 100);
      const grandTotal = discountedSubtotal + shippingFee + taxAmount;

      const requiresDeliveryChargeAdvance = paymentMethod === 'COD' && shippingFee > 0;
      if (requiresDeliveryChargeAdvance) {
        if (!isValidPhoneBD(deliveryChargeSenderPhone) || deliveryChargeTransactionId.length < 4) {
          throw new Error(
            'DELIVERY_CHARGE_ERROR:For Cash on Delivery, please submit your advance delivery charge payment confirmation (sender bKash/Nagad number and TrxID).'
          );
        }
      }

      const orderNumber = `MS-${crypto.randomInt(100000, 999999)}`;
      const order: OrderRecord = {
        id: `ord-${crypto.randomUUID()}`,
        orderNumber,
        userId: authUserRecord?.id,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        deliveryZoneId: zone.id,
        deliveryZoneName: zone.name,
        specialPackaging,
        giftMessage: giftMessage || undefined,
        items: orderItems,
        subtotal,
        productSavings,
        couponCode: appliedCouponCode,
        couponDiscount,
        loyaltyPointsUsed,
        loyaltyDiscount,
        shippingFee,
        taxAmount,
        grandTotal,
        paymentMethod,
        paymentStatus: 'Pending',
        paymentSenderPhone: isManualBkash || isManualNagad ? paymentSenderPhone : undefined,
        paymentTransactionId: isManualBkash || isManualNagad ? paymentTransactionId : undefined,
        deliveryChargeStatus: requiresDeliveryChargeAdvance ? 'Pending' : 'Not Required',
        deliveryChargePaymentMethod: requiresDeliveryChargeAdvance ? deliveryChargePaymentMethod : undefined,
        deliveryChargeSenderPhone: requiresDeliveryChargeAdvance ? deliveryChargeSenderPhone : undefined,
        deliveryChargeTransactionId: requiresDeliveryChargeAdvance ? deliveryChargeTransactionId : undefined,
        deliveryChargeAmount: requiresDeliveryChargeAdvance ? shippingFee : 0,
        deliveryChargeSubmittedAt: requiresDeliveryChargeAdvance ? now : undefined,
        orderStatus: 'Pending',
        timeline: [
          {
            status: 'Pending',
            note: requiresDeliveryChargeAdvance
              ? `ক্যাশ অন ডেলিভারি — অগ্রিম ডেলিভারি চার্জ ৳${shippingFee} (${deliveryChargePaymentMethod}: ${deliveryChargeSenderPhone}, TrxID: ${deliveryChargeTransactionId}) যাচাইয়ের জন্য জমা দেওয়া হয়েছে (Delivery Pending)`
              : isManualBkash || isManualNagad
              ? `${paymentMethod === 'bKash' ? 'বিকাশ' : 'নগদ'} (${paymentSenderPhone}, TrxID: ${paymentTransactionId}) পেমেন্ট যাচাইয়ের জন্য অর্ডার গৃহীত হয়েছে`
              : `${paymentMethod === 'COD' ? 'ক্যাশ অন ডেলিভারি' : paymentMethod} মাধ্যমে অর্ডারটি গৃহীত হয়েছে`,
            timestamp: now,
          },
        ],
        refundRequest: { requested: false, reason: '', status: 'None' },
        createdAt: now,
        updatedAt: now,
      };

      db.orders.unshift(order);

      if (authUserRecord) {
        const earnedPoints = Math.max(1, Math.floor(grandTotal / 100));
        authUserRecord.loyaltyPoints += earnedPoints;
        authUserRecord.updatedAt = now;

        const cart = db.carts.find((c) => c.userId === authUserRecord.id);
        if (cart) {
          cart.items = [];
          cart.updatedAt = now;
        }

        db.notifications.unshift({
          id: `notif-${crypto.randomUUID()}`,
          userId: authUserRecord.id,
          title: `অর্ডার ${orderNumber} গৃহীত হয়েছে`,
          message: `আপনার ৳${grandTotal} টাকার অর্ডারটি নিশ্চিত করার জন্য তালিকাভুক্ত হয়েছে এবং আপনি ${earnedPoints} লয়্যালটি পয়েন্ট পেয়েছেন।`,
          type: 'order',
          isRead: false,
          link: `/orders/${order.id}`,
          createdAt: now,
        });
      }

      return order;
    });

    emitOrderUpdate(createdOrder);
    res.status(201).json({ order: createdOrder });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'অর্ডারটি সম্পন্ন করা যায়নি।';
    if (
      msg.startsWith('INSUFFICIENT_STOCK:') ||
      msg.startsWith('MIN_ORDER:') ||
      msg.startsWith('COUPON_ERROR:') ||
      msg.startsWith('DELIVERY_CHARGE_ERROR:')
    ) {
      return res.status(400).json({ error: msg.split(':').slice(1).join(':') });
    }
    if (msg === 'INVALID_ITEM' || msg === 'INVALID_ZONE') {
      return res.status(400).json({ error: 'কার্টের পণ্য বা ডেলিভারি এলাকা সঠিক নয়।' });
    }
    res.status(400).json({ error: 'অর্ডারটি সম্পন্ন করা যায়নি। অনুগ্রহ করে তথ্যগুলো আবার যাচাই করুন।' });
  }
});

router.get('/orders/my', authenticate, async (req: AuthenticatedRequest, res) => {
  const db = await readDb();
  const orders = db.orders.filter(
    (o) => o.userId === req.authUser!.id || o.customerEmail === req.authUser!.email
  );
  res.json({ orders });
});

router.get('/orders/track/:orderNumber', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const orderNumber = sanitizeString(req.params.orderNumber, 40).toUpperCase();
  const phoneQuery = sanitizeString(req.query.phone, 20).replace(/\D/g, '');
  const db = await readDb();
  const order = db.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
  if (!order) {
    return res.status(404).json({ error: `${orderNumber} নম্বরের কোনো অর্ডার খুঁজে পাওয়া যায়নি।` });
  }

  const isOwnerOrAdmin =
    req.authUser &&
    (req.authUser.role === 'admin' ||
      order.userId === req.authUser.id ||
      order.customerEmail === req.authUser.email);

  if (isOwnerOrAdmin) {
    return res.json({ order, verifiedFull: true });
  }

  if (phoneQuery && order.customerPhone.replace(/\D/g, '').endsWith(phoneQuery.slice(-6))) {
    return res.json({ order, verifiedFull: true });
  }

  // Return safe redacted tracking status if phone wasn't supplied yet
  return res.json({
    verifiedFull: false,
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      shippingFee: order.shippingFee,
      deliveryChargeStatus: order.deliveryChargeStatus || 'Not Required',
      deliveryChargePaymentMethod: order.deliveryChargePaymentMethod,
      deliveryChargeAmount: order.deliveryChargeAmount ?? order.shippingFee,
      deliveryChargeApprovedAt: order.deliveryChargeApprovedAt,
      deliveryZoneName: order.deliveryZoneName,
      timeline: order.timeline,
      createdAt: order.createdAt,
      items: order.items.map((i) => ({
        productName: i.productName,
        weightLabel: i.weightLabel,
        quantity: i.quantity,
      })),
    },
  });
});

// Real-time order status SSE stream (emits only non-PII status fields)
router.get('/orders/stream/:orderIdOrNumber', async (req, res) => {
  const key = sanitizeString(req.params.orderIdOrNumber, 80);
  if (!key) {
    return res.status(400).json({ error: 'Invalid order identifier.' });
  }
  const db = await readDb();
  const order = db.orders.find(
    (o) => o.id === key || o.orderNumber.toUpperCase() === key.toUpperCase()
  );
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendEvent = (payload: unknown) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  sendEvent({
    orderId: order.id,
    orderNumber: order.orderNumber.toUpperCase(),
    deliveryChargeStatus: order.deliveryChargeStatus || 'Not Required',
    deliveryChargeApprovedAt: order.deliveryChargeApprovedAt,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt,
  });

  const unsubscribe = subscribeOrderUpdate(order.id, sendEvent);
  const keepAlive = setInterval(() => {
    res.write(': keepalive\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
  });
});

// Customer submission / resubmission of advance delivery charge payment confirmation
router.post('/orders/:id/delivery-charge-confirm', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const id = sanitizeString(req.params.id, 80);
  const paymentMethodRaw = sanitizeString(req.body?.paymentMethod, 20);
  const paymentMethod: 'bKash' | 'Nagad' = paymentMethodRaw === 'Nagad' ? 'Nagad' : 'bKash';
  const senderPhone = sanitizeString(req.body?.senderPhone, 20);
  const transactionId = sanitizeString(req.body?.transactionId, 50).toUpperCase();
  const customerPhoneVerify = sanitizeString(req.body?.customerPhone, 20).replace(/\D/g, '');

  if (!isValidPhoneBD(senderPhone) || transactionId.length < 4) {
    return res.status(400).json({
      error: 'Please enter a valid sender bKash/Nagad number and Transaction ID (TrxID).',
    });
  }

  try {
    const updated = await mutateDb((db) => {
      const target = db.orders.find(
        (o) => o.id === id || o.orderNumber.toUpperCase() === id.toUpperCase()
      );
      if (!target) throw new Error('NOT_FOUND');

      const isOwnerOrAdmin =
        req.authUser &&
        (req.authUser.role === 'admin' ||
          target.userId === req.authUser.id ||
          target.customerEmail === req.authUser.email);
      const isPhoneVerified =
        customerPhoneVerify.length >= 6 &&
        target.customerPhone.replace(/\D/g, '').endsWith(customerPhoneVerify.slice(-6));

      if (!isOwnerOrAdmin && !isPhoneVerified) {
        throw new Error('FORBIDDEN');
      }
      if (target.deliveryChargeStatus === 'Approved') {
        throw new Error('ALREADY_APPROVED');
      }

      const now = new Date().toISOString();
      target.deliveryChargePaymentMethod = paymentMethod;
      target.deliveryChargeSenderPhone = senderPhone;
      target.deliveryChargeTransactionId = transactionId;
      target.deliveryChargeAmount = target.shippingFee;
      target.deliveryChargeStatus = 'Pending';
      target.deliveryChargeSubmittedAt = now;
      target.updatedAt = now;
      target.timeline.push({
        status: target.orderStatus,
        note: `Advance delivery charge confirmation submitted (${paymentMethod}: ${senderPhone}, TrxID: ${transactionId}) — Delivery Pending`,
        timestamp: now,
      });
      return target;
    });

    emitOrderUpdate(updated);
    res.json({ order: updated, message: 'Delivery charge payment confirmation submitted. Status: Delivery Pending.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND') return res.status(404).json({ error: 'Order not found.' });
    if (msg === 'FORBIDDEN') {
      return res.status(403).json({ error: 'Please enter the order phone number to verify ownership.' });
    }
    if (msg === 'ALREADY_APPROVED') {
      return res.status(400).json({ error: 'This delivery charge payment is already approved.' });
    }
    res.status(500).json({ error: 'Unable to submit payment confirmation.' });
  }
});

router.get('/orders/:id', authenticate, async (req: AuthenticatedRequest, res) => {
  const id = sanitizeString(req.params.id, 80);
  const db = await readDb();
  const order = db.orders.find((o) => o.id === id || o.orderNumber === id);
  if (!order) {
    return res.status(404).json({ error: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' });
  }
  const isAllowed =
    req.authUser!.role === 'admin' ||
    order.userId === req.authUser!.id ||
    order.customerEmail === req.authUser!.email;
  if (!isAllowed) {
    return res.status(403).json({ error: 'এই অর্ডার দেখার অনুমতি নেই।' });
  }
  res.json({ order });
});

router.post('/orders/:id/cancel', authenticate, async (req: AuthenticatedRequest, res) => {
  const id = sanitizeString(req.params.id, 80);
  const reason = sanitizeString(req.body?.reason, 300) || 'ক্রেতা কর্তৃক বাতিলকৃত';

  try {
    const order = await mutateDb((db) => {
      const target = db.orders.find((o) => o.id === id);
      if (!target) throw new Error('NOT_FOUND');
      const isOwner =
        target.userId === req.authUser!.id ||
        target.customerEmail === req.authUser!.email ||
        req.authUser!.role === 'admin';
      if (!isOwner) throw new Error('FORBIDDEN');
      if (!['Pending', 'Confirmed'].includes(target.orderStatus)) {
        throw new Error('CANNOT_CANCEL');
      }

      const now = new Date().toISOString();
      target.orderStatus = 'Cancelled';
      target.cancellationReason = reason;
      target.updatedAt = now;
      target.timeline.push({
        status: 'Cancelled',
        note: reason,
        timestamp: now,
      });

      // Restore variant stock atomically
      for (const item of target.items) {
        const product = db.products.find((p) => p.id === item.productId);
        const variant = product?.variants.find((v) => v.id === item.variantId);
        if (product && variant) {
          const prev = variant.stock;
          variant.stock += item.quantity;
          product.soldCount = Math.max(0, product.soldCount - item.quantity);
          db.inventoryLogs.unshift({
            id: `inv-${crypto.randomUUID()}`,
            productId: product.id,
            productName: product.name,
            variantId: variant.id,
            variantLabel: variant.weightLabel,
            type: 'order_restore',
            quantityChange: item.quantity,
            previousStock: prev,
            newStock: variant.stock,
            reason: `অর্ডার ${target.orderNumber} বাতিল হওয়ায় স্টক ফেরত`,
            actorId: req.authUser!.id,
            createdAt: now,
          });
        }
      }
      return target;
    });
    res.json({ order });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND') return res.status(404).json({ error: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' });
    if (msg === 'FORBIDDEN') return res.status(403).json({ error: 'অনুমতি নেই।' });
    if (msg === 'CANNOT_CANCEL') {
      return res.status(400).json({ error: 'প্যাকেজিং বা ডেলিভারির জন্য পাঠানো অর্ডার সরাসরি বাতিল করা যায় না।' });
    }
    res.status(500).json({ error: 'অর্ডার বাতিল করা সম্ভব হয়নি।' });
  }
});

router.post('/orders/:id/refund', authenticate, async (req: AuthenticatedRequest, res) => {
  const id = sanitizeString(req.params.id, 80);
  const reason = sanitizeString(req.body?.reason, 400);
  if (!reason) {
    return res.status(400).json({ error: 'অনুগ্রহ করে রিটার্ন বা রিফান্ডের কারণ উল্লেখ করুন।' });
  }

  try {
    const order = await mutateDb((db) => {
      const target = db.orders.find((o) => o.id === id);
      if (!target) throw new Error('NOT_FOUND');
      const isOwner =
        target.userId === req.authUser!.id || target.customerEmail === req.authUser!.email;
      if (!isOwner) throw new Error('FORBIDDEN');
      if (target.orderStatus !== 'Delivered') {
        throw new Error('ONLY_DELIVERED');
      }
      const now = new Date().toISOString();
      target.refundRequest = {
        requested: true,
        reason,
        status: 'Pending',
        requestedAt: now,
      };
      target.updatedAt = now;
      return target;
    });
    res.json({ order });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ONLY_DELIVERED') {
      return res.status(400).json({ error: 'শুধুমাত্র ডেলিভারি সম্পন্ন হওয়া অর্ডারের জন্য রিটার্ন/রিফান্ড আবেদন করা যায়।' });
    }
    res.status(400).json({ error: 'রিফান্ড আবেদন জমা দেওয়া যায়নি।' });
  }
});

router.get('/notifications', authenticate, async (req: AuthenticatedRequest, res) => {
  const db = await readDb();
  const notifications = db.notifications
    .filter((n) => n.userId === req.authUser!.id)
    .slice(0, 30);
  res.json({ notifications });
});

router.put('/notifications/read', authenticate, async (req: AuthenticatedRequest, res) => {
  await mutateDb((db) => {
    db.notifications.forEach((n) => {
      if (n.userId === req.authUser!.id) {
        n.isRead = true;
      }
    });
  });
  res.json({ ok: true });
});

export default router;
