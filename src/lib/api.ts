import axios from 'axios';
import type { DeliveryChargeStatus, OrderStatus, PaymentMethod, PaymentStatus } from '../types';

let inMemoryToken: string | null = null;

export function setAuthTokenMemory(token: string | null) {
  inMemoryToken = token;
}

export function getAuthTokenMemory(): string | null {
  return inMemoryToken;
}

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number): string {
  const formatted = Math.round(amount).toLocaleString('en-IN');
  return `৳${toBnDigits(formatted)}`;
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function extractErrorMessage(err: unknown, fallback = 'দুঃখিত, কিছু একটা সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string; message?: string } | undefined;
    if (data?.error) return data.error;
    if (data?.message) return data.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function safeImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    // fallback
  }
  return '';
}

export const ORDER_STATUS_BN: Record<OrderStatus, string> = {
  Pending: 'অপেক্ষমাণ',
  Confirmed: 'নিশ্চিতকৃত',
  Processing: 'প্রস্তুত হচ্ছে',
  Packed: 'প্যাকেট করা হয়েছে',
  Shipped: 'কুরিয়ারে পাঠানো হয়েছে',
  'Out for Delivery': 'ডেলিভারির পথে',
  Delivered: 'ডেলিভারি সম্পন্ন',
  Cancelled: 'বাতিল হয়েছে',
  Returned: 'ফেরত এসেছে',
  Refunded: 'রিফান্ড সম্পন্ন',
};

export const PAYMENT_STATUS_BN: Record<PaymentStatus, string> = {
  Pending: 'বাকি',
  Paid: 'পরিশোধিত',
  Failed: 'ব্যর্থ',
  Refunded: 'রিফান্ডকৃত',
};

export const PAYMENT_METHOD_BN: Record<PaymentMethod, string> = {
  COD: 'ক্যাশ অন ডেলিভারি',
  bKash: 'বিকাশ',
  Nagad: 'নগদ',
  SSLCommerz: 'এসএসএলকমার্জ / কার্ড',
  Card: 'ডেবিট / ক্রেডিট কার্ড',
};

export function getDeliveryChargeLabel(status?: DeliveryChargeStatus): string {
  if (status === 'Approved') return 'Delivery Successful';
  if (status === 'Pending' || status === 'Rejected') return 'Delivery Pending';
  return '';
}

