import mongoose, { Schema } from 'mongoose';

const SavedAddressSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    recipientName: { type: String, required: true },
    phone: { type: String, required: true },
    street: { type: String, required: true },
    area: { type: String, required: true },
    city: { type: String, required: true },
    district: { type: String, required: true },
    postalCode: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false }
);

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    phone: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    isBlocked: { type: Boolean, default: false },
    loyaltyPoints: { type: Number, default: 0 },
    referralCode: { type: String, required: true, index: true },
    referredBy: { type: String },
    addresses: [SavedAddressSchema],
    resetTokenHash: { type: String },
    resetTokenExpiresAt: { type: String },
    passwordLastUpdatedAt: { type: String },
  },
  { timestamps: true }
);

const CategorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ProductVariantSchema = new Schema(
  {
    id: { type: String, required: true },
    weightLabel: { type: String, required: true },
    grams: { type: Number, required: true },
    sku: { type: String, required: true },
    price: { type: Number, required: true },
    originalPrice: { type: Number, required: true },
    stock: { type: Number, required: true, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
  },
  { _id: false }
);

const ProductSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    shortDescription: { type: String, required: true },
    description: { type: String, required: true },
    categoryId: { type: String, required: true, index: true },
    categoryName: { type: String, required: true },
    categorySlug: { type: String, required: true, index: true },
    images: [{ type: String }],
    variants: [ProductVariantSchema],
    ingredients: [{ type: String }],
    allergens: [{ type: String }],
    origin: { type: String, default: 'Bangladesh' },
    preparationMethod: { type: String, default: '' },
    storageInstructions: { type: String, default: '' },
    shelfLife: { type: String, default: '' },
    nutrition: {
      servingSize: String,
      calories: String,
      protein: String,
      carbs: String,
      fat: String,
      sugar: String,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false },
    isTrending: { type: Boolean, default: false },
    isOrganic: { type: Boolean, default: true },
    isGiftable: { type: Boolean, default: false },
    ratingAverage: { type: Number, default: 5 },
    ratingCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
    frequentlyBoughtWith: [{ type: String }],
    tags: [{ type: String }],
  },
  { timestamps: true }
);
ProductSchema.index({ name: 'text', shortDescription: 'text', tags: 'text', ingredients: 'text' });

const ProductBatchSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    variantId: { type: String, required: true },
    variantLabel: { type: String, required: true },
    batchNumber: { type: String, required: true, index: true },
    productionDate: { type: String, required: true },
    expiryDate: { type: String, required: true },
    initialQuantity: { type: Number, required: true },
    remainingQuantity: { type: Number, required: true },
    notes: { type: String },
  },
  { timestamps: true }
);

const InventoryLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    variantId: { type: String, required: true },
    variantLabel: { type: String, required: true },
    type: { type: String, required: true },
    quantityChange: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, required: true },
    batchNumber: { type: String },
    actorId: { type: String },
  },
  { timestamps: true }
);

const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    customerPhone: { type: String, required: true },
    shippingAddress: {
      street: String,
      area: String,
      city: String,
      district: String,
      postalCode: String,
    },
    deliveryZoneId: { type: String, required: true },
    deliveryZoneName: { type: String, required: true },
    specialPackaging: { type: Boolean, default: false },
    giftMessage: { type: String },
    items: [
      {
        productId: String,
        productName: String,
        slug: String,
        image: String,
        variantId: String,
        weightLabel: String,
        sku: String,
        quantity: Number,
        unitPrice: Number,
        originalUnitPrice: Number,
        lineTotal: Number,
      },
    ],
    subtotal: { type: Number, required: true },
    productSavings: { type: Number, default: 0 },
    couponCode: { type: String },
    couponDiscount: { type: Number, default: 0 },
    loyaltyPointsUsed: { type: Number, default: 0 },
    loyaltyDiscount: { type: Number, default: 0 },
    shippingFee: { type: Number, required: true },
    taxAmount: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentStatus: { type: String, default: 'Pending', index: true },
    paymentSenderPhone: { type: String },
    paymentTransactionId: { type: String },
    deliveryChargeStatus: { type: String, default: 'Not Required', index: true },
    deliveryChargePaymentMethod: { type: String },
    deliveryChargeSenderPhone: { type: String },
    deliveryChargeTransactionId: { type: String },
    deliveryChargeAmount: { type: Number, default: 0 },
    deliveryChargeSubmittedAt: { type: String },
    deliveryChargeApprovedAt: { type: String },
    deliveryChargeApprovedBy: { type: String },
    orderStatus: { type: String, default: 'Pending', index: true },
    timeline: [{ status: String, note: String, timestamp: String }],
    cancellationReason: { type: String },
    refundRequest: {
      requested: { type: Boolean, default: false },
      reason: String,
      status: { type: String, default: 'None' },
      requestedAt: String,
    },
  },
  { timestamps: true }
);

const CartSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    items: [{ productId: String, variantId: String, quantity: Number }],
  },
  { timestamps: true }
);

const WishlistSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    productIds: [{ type: String }],
  },
  { timestamps: true }
);

const ReviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    productId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true },
    comment: { type: String, required: true },
    verifiedPurchase: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const ProductQuestionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    productId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    question: { type: String, required: true },
    answer: { type: String },
    answeredBy: { type: String },
    answeredAt: { type: String },
  },
  { timestamps: true }
);

const CouponSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true, uppercase: true, index: true },
    description: { type: String, default: '' },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    discountValue: { type: Number, required: true },
    minPurchaseAmount: { type: Number, default: 0 },
    maxDiscountAmount: { type: Number },
    usageLimit: { type: Number, default: 100 },
    usedCount: { type: Number, default: 0 },
    applicableCategoryIds: [{ type: String }],
    applicableProductIds: [{ type: String }],
    expiresAt: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const BannerSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    ctaLabel: { type: String, default: 'Shop Now' },
    ctaLink: { type: String, default: '/shop' },
    image: { type: String, default: '' },
    placement: { type: String, enum: ['hero', 'announcement', 'seasonal'], default: 'hero' },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const StoreSettingSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    storeName: String,
    tagline: String,
    supportEmail: String,
    supportPhone: String,
    whatsappNumber: String,
    kitchenAddress: String,
    freeShippingThreshold: Number,
    minimumOrderAmount: Number,
    taxRatePercent: Number,
    deliveryZones: [{ id: String, name: String, description: String, fee: Number, estimatedDays: String }],
    aboutStory: String,
    returnPolicy: String,
    socialLinks: { facebook: String, instagram: String, youtube: String },
    paymentMethodsEnabled: { COD: Boolean, bKash: Boolean, Nagad: Boolean, SSLCommerz: Boolean },
    bkashNumber: String,
    nagadNumber: String,
    deliveryPaymentNumber: String,
  },
  { timestamps: true }
);

const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    title: String,
    message: String,
    type: String,
    isRead: { type: Boolean, default: false },
    link: String,
  },
  { timestamps: true }
);

const ContactMessageSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    email: String,
    phone: String,
    subject: String,
    inquiryType: String,
    orderNumber: String,
    message: String,
    status: { type: String, default: 'new' },
    adminReply: String,
  },
  { timestamps: true }
);

const NewsletterSubscriberSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true },
  },
  { timestamps: true }
);

export const MongooseModels = {
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  Category: mongoose.models.Category || mongoose.model('Category', CategorySchema),
  Product: mongoose.models.Product || mongoose.model('Product', ProductSchema),
  ProductBatch: mongoose.models.ProductBatch || mongoose.model('ProductBatch', ProductBatchSchema),
  InventoryLog: mongoose.models.InventoryLog || mongoose.model('InventoryLog', InventoryLogSchema),
  Order: mongoose.models.Order || mongoose.model('Order', OrderSchema),
  Cart: mongoose.models.Cart || mongoose.model('Cart', CartSchema),
  Wishlist: mongoose.models.Wishlist || mongoose.model('Wishlist', WishlistSchema),
  Review: mongoose.models.Review || mongoose.model('Review', ReviewSchema),
  ProductQuestion: mongoose.models.ProductQuestion || mongoose.model('ProductQuestion', ProductQuestionSchema),
  Coupon: mongoose.models.Coupon || mongoose.model('Coupon', CouponSchema),
  Banner: mongoose.models.Banner || mongoose.model('Banner', BannerSchema),
  StoreSetting: mongoose.models.StoreSetting || mongoose.model('StoreSetting', StoreSettingSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', NotificationSchema),
  ContactMessage: mongoose.models.ContactMessage || mongoose.model('ContactMessage', ContactMessageSchema),
  NewsletterSubscriber:
    mongoose.models.NewsletterSubscriber || mongoose.model('NewsletterSubscriber', NewsletterSubscriberSchema),
};
