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

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isBlocked: boolean;
  loyaltyPoints: number;
  referralCode: string;
  addresses: SavedAddress[];
  passwordLastUpdatedAt?: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  displayOrder: number;
  isActive: boolean;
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

export interface Product {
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
}

export interface ProductBatch {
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
}

export interface Review {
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

export interface ProductQuestion {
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

export interface CartItem {
  productId: string;
  productName: string;
  slug: string;
  image: string;
  categoryName: string;
  variantId: string;
  weightLabel: string;
  sku: string;
  unitPrice: number;
  originalUnitPrice: number;
  stock: number;
  quantity: number;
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

export interface OrderItem {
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

export interface Order {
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
  items: OrderItem[];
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
  timeline: { status: OrderStatus; note: string; timestamp: string }[];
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

export interface Banner {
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

export interface StoreSettings {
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
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchaseAmount: number;
  maxDiscountAmount?: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: string;
  isActive: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'loyalty' | 'promo' | 'system';
  isRead: boolean;
  link?: string;
  createdAt: string;
}
