export type UserRole = 'customer' | 'admin';

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  area: string;
  city: string;
  district: string;
  postalCode: string;
  isDefault: boolean;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  isBlocked: boolean;
  loyaltyPoints: number;
  referralCode: string;
  referredBy?: string;
  addresses: SavedAddress[];
  resetTokenHash?: string;
  resetTokenExpiresAt?: string;
  passwordLastUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface ProductVariant {
  id: string;
  weightLabel: string;
  grams: number;
  sku: string;
  price: number;
  originalPrice: number;
  stock: number;
  lowStockThreshold: number;
}

export interface NutritionFact {
  servingSize: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  sugar?: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  images: string[];
  variants: ProductVariant[];
  ingredients: string[];
  allergens: string[];
  origin: string;
  preparationMethod: string;
  storageInstructions: string;
  shelfLife: string;
  nutrition: NutritionFact;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  isOrganic: boolean;
  isGiftable: boolean;
  ratingAverage: number;
  ratingCount: number;
  soldCount: number;
  frequentlyBoughtWith: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductBatchRecord {
  id: string;
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  batchNumber: string;
  productionDate: string;
  expiryDate: string;
  initialQuantity: number;
  remainingQuantity: number;
  notes?: string;
  createdAt: string;
}

export interface InventoryLogRecord {
  id: string;
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  type: 'stock_in' | 'stock_out' | 'adjustment' | 'order_deduct' | 'order_restore';
  quantityChange: number;
  previousStock: number;
  newStock: number;
  reason: string;
  batchNumber?: string;
  actorId?: string;
  createdAt: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'
  | 'Refunded';

export type PaymentMethod = 'COD' | 'bKash' | 'Nagad' | 'SSLCommerz' | 'Card';
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';
export type DeliveryChargeStatus = 'Not Required' | 'Pending' | 'Approved' | 'Rejected';

export interface OrderItemRecord {
  productId: string;
  productName: string;
  slug: string;
  image: string;
  variantId: string;
  weightLabel: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  originalUnitPrice: number;
  lineTotal: number;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    street: string;
    area: string;
    city: string;
    district: string;
    postalCode: string;
  };
  deliveryZoneId: string;
  deliveryZoneName: string;
  specialPackaging: boolean;
  giftMessage?: string;
  items: OrderItemRecord[];
  subtotal: number;
  productSavings: number;
  couponCode?: string;
  couponDiscount: number;
  loyaltyPointsUsed: number;
  loyaltyDiscount: number;
  shippingFee: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentSenderPhone?: string;
  paymentTransactionId?: string;
  deliveryChargeStatus?: DeliveryChargeStatus;
  deliveryChargePaymentMethod?: 'bKash' | 'Nagad';
  deliveryChargeSenderPhone?: string;
  deliveryChargeTransactionId?: string;
  deliveryChargeAmount?: number;
  deliveryChargeSubmittedAt?: string;
  deliveryChargeApprovedAt?: string;
  deliveryChargeApprovedBy?: string;
  orderStatus: OrderStatus;
  timeline: OrderTimelineEntry[];
  cancellationReason?: string;
  refundRequest?: {
    requested: boolean;
    reason: string;
    status: 'None' | 'Pending' | 'Approved' | 'Rejected';
    requestedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CartItemRecord {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface CartRecord {
  userId: string;
  items: CartItemRecord[];
  updatedAt: string;
}

export interface WishlistRecord {
  userId: string;
  productIds: string[];
  updatedAt: string;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface ProductQuestionRecord {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  question: string;
  answer?: string;
  answeredBy?: string;
  answeredAt?: string;
  createdAt: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchaseAmount: number;
  maxDiscountAmount?: number;
  usageLimit: number;
  usedCount: number;
  applicableCategoryIds: string[];
  applicableProductIds: string[];
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
}

export interface BannerRecord {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  image: string;
  placement: 'hero' | 'announcement' | 'seasonal';
  isActive: boolean;
  displayOrder: number;
}

export interface DeliveryZone {
  id: string;
  name: string;
  description: string;
  fee: number;
  estimatedDays: string;
}

export interface StoreSettingRecord {
  id: string;
  storeName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  kitchenAddress: string;
  freeShippingThreshold: number;
  minimumOrderAmount: number;
  taxRatePercent: number;
  deliveryZones: DeliveryZone[];
  aboutStory: string;
  returnPolicy: string;
  socialLinks: {
    facebook: string;
    instagram: string;
    youtube: string;
  };
  paymentMethodsEnabled: {
    COD: boolean;
    bKash: boolean;
    Nagad: boolean;
    SSLCommerz: boolean;
  };
  bkashNumber?: string;
  nagadNumber?: string;
  deliveryPaymentNumber?: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'loyalty' | 'promo' | 'system';
  isRead: boolean;
  link?: string;
  createdAt: string;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  inquiryType: 'general' | 'bulk_order' | 'order_support' | 'corporate_gift';
  orderNumber?: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: string;
}

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  createdAt: string;
}

export interface DatabaseSnapshot {
  users: UserRecord[];
  categories: CategoryRecord[];
  products: ProductRecord[];
  batches: ProductBatchRecord[];
  inventoryLogs: InventoryLogRecord[];
  orders: OrderRecord[];
  carts: CartRecord[];
  wishlists: WishlistRecord[];
  reviews: ReviewRecord[];
  questions: ProductQuestionRecord[];
  coupons: CouponRecord[];
  banners: BannerRecord[];
  settings: StoreSettingRecord;
  notifications: NotificationRecord[];
  contactMessages: ContactMessageRecord[];
  subscribers: NewsletterSubscriberRecord[];
}
