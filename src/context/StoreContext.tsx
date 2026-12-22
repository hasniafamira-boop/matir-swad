import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage, setAuthTokenMemory } from '../lib/api';
import { getFallbackBootstrap } from '../lib/catalogFallback';
import type {
  Banner,
  CartItem,
  Category,
  Product,
  ProductVariant,
  Review,
  StoreSettings,
  UserProfile,
} from '../types';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface StoreContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  categories: Category[];
  banners: Banner[];
  settings: StoreSettings | null;
  featuredProducts: Product[];
  bestSellers: Product[];
  newArrivals: Product[];
  trendingProducts: Product[];
  verifiedReviews: Review[];
  bootstrapLoading: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  wishlistIds: string[];
  recentlyViewedIds: string[];
  recordRecentlyViewed: (productId: string) => void;
  addToCart: (product: Product, variant: ProductVariant, quantity?: number, openDrawer?: boolean) => void;
  updateCartQuantity: (productId: string, variantId: string, quantity: number) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  loginWithSession: (token: string, user: UserProfile) => Promise<void>;
  updateUserSession: (token: string, user: UserProfile) => void;
  refreshUser: () => Promise<void>;
  logout: () => void;
  refreshBootstrap: () => Promise<void>;
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
  confirmAction: (opts: ConfirmDialogState) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const GUEST_CART_KEY = 'matir_swad_guest_cart_v1';
const RECENTLY_VIEWED_KEY = 'matir_swad_recent_v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [verifiedReviews, setVerifiedReviews] = useState<Review[]>([]);
  const [bootstrapLoading, setBootstrapLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_CART_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENTLY_VIEWED_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const confirmAction = useCallback((opts: ConfirmDialogState) => {
    setConfirmState(opts);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    const applyBootstrap = (data: ReturnType<typeof getFallbackBootstrap>) => {
      setCategories(data.categories || []);
      setBanners(data.banners || []);
      setSettings(data.settings || null);
      setFeaturedProducts(data.featuredProducts || []);
      setBestSellers(data.bestSellers || []);
      setNewArrivals(data.newArrivals || []);
      setTrendingProducts(data.trendingProducts || []);
      setVerifiedReviews(data.verifiedReviews || []);
    };

    const isValidBootstrap = (d: unknown): d is ReturnType<typeof getFallbackBootstrap> =>
      typeof d === 'object' &&
      d !== null &&
      Array.isArray((d as { categories?: unknown }).categories) &&
      (d as { categories: unknown[] }).categories.length > 0;

    try {
      const { data } = await api.get('/store/bootstrap');
      if (isValidBootstrap(data)) {
        applyBootstrap(data);
        return;
      }
      throw new Error('INVALID_BOOTSTRAP_PAYLOAD');
    } catch {
      try {
        await new Promise((r) => setTimeout(r, 700));
        const { data } = await api.get('/store/bootstrap');
        if (isValidBootstrap(data)) {
          applyBootstrap(data);
          return;
        }
      } catch {
        // Fall through to local catalog resilience fallback
      }
      applyBootstrap(getFallbackBootstrap());
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const syncCartWithServer = useCallback(
    async (nextCart: CartItem[], activeUser: UserProfile | null) => {
      if (!activeUser) return;
      try {
        const payload = nextCart.map((c) => ({
          productId: c.productId,
          variantId: c.variantId,
          quantity: c.quantity,
        }));
        const { data } = await api.post('/cart/sync', { items: payload });
        if (Array.isArray(data.items)) {
          setCart(data.items);
        }
      } catch {
        // non-blocking sync
      }
    },
    []
  );

  const loginWithSession = useCallback(
    async (token: string, nextUser: UserProfile) => {
      setAuthTokenMemory(token);
      setUser(nextUser);
      setAuthLoading(true);
      try {
        const [wlRes, serverCartRes] = await Promise.all([
          api.get('/wishlist'),
          api.get('/cart'),
        ]);
        setWishlistIds(wlRes.data.productIds || []);
        const serverItems: CartItem[] = serverCartRes.data.items || [];
        // Merge guest cart into server cart
        const merged = [...serverItems];
        for (const guestItem of cart) {
          const existing = merged.find(
            (m) => m.productId === guestItem.productId && m.variantId === guestItem.variantId
          );
          if (existing) {
            existing.quantity = Math.min(existing.stock, existing.quantity + guestItem.quantity);
          } else {
            merged.push(guestItem);
          }
        }
        setCart(merged);
        if (merged.length > 0) {
          await syncCartWithServer(merged, nextUser);
        }
      } catch {
        // ignore secondary sync failure
      } finally {
        setAuthLoading(false);
      }
    },
    [cart, syncCartWithServer]
  );

  const updateUserSession = useCallback((token: string, nextUser: UserProfile) => {
    setAuthTokenMemory(token);
    setUser(nextUser);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    setAuthTokenMemory(null);
    setUser(null);
    setWishlistIds([]);
    notify('নিরাপদভাবে লগআউট সম্পন্ন হয়েছে।', 'info');
  }, [notify]);

  const addToCart = useCallback(
    (product: Product, variant: ProductVariant, quantity = 1, openDrawer = true) => {
      if (variant.stock < 1) {
        notify(`${product.name} (${variant.weightLabel}) বর্তমানে স্টকে নেই।`, 'error');
        return;
      }
      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (i) => i.productId === product.id && i.variantId === variant.id
        );
        const next = [...prev];
        if (existingIdx >= 0) {
          const newQty = Math.min(variant.stock, next[existingIdx].quantity + quantity);
          next[existingIdx] = { ...next[existingIdx], quantity: newQty, unitPrice: variant.price, stock: variant.stock };
        } else {
          next.push({
            productId: product.id,
            productName: product.name,
            slug: product.slug,
            image: product.images[0] || '',
            categoryName: product.categoryName,
            variantId: variant.id,
            weightLabel: variant.weightLabel,
            sku: variant.sku,
            unitPrice: variant.price,
            originalUnitPrice: variant.originalPrice,
            stock: variant.stock,
            quantity: Math.min(variant.stock, Math.max(1, quantity)),
          });
        }
        if (user) {
          void syncCartWithServer(next, user);
        }
        return next;
      });
      notify(`${product.name} (${variant.weightLabel}) কার্টে যোগ করা হয়েছে।`);
      if (openDrawer) setCartOpen(true);
    },
    [notify, syncCartWithServer, user]
  );

  const updateCartQuantity = useCallback(
    (productId: string, variantId: string, quantity: number) => {
      setCart((prev) => {
        const next =
          quantity <= 0
            ? prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
            : prev.map((i) =>
                i.productId === productId && i.variantId === variantId
                  ? { ...i, quantity: Math.min(Math.max(1, i.stock), quantity) }
                  : i
              );
        if (user) void syncCartWithServer(next, user);
        return next;
      });
    },
    [syncCartWithServer, user]
  );

  const removeFromCart = useCallback(
    (productId: string, variantId: string) => {
      setCart((prev) => {
        const next = prev.filter((i) => !(i.productId === productId && i.variantId === variantId));
        if (user) void syncCartWithServer(next, user);
        return next;
      });
    },
    [syncCartWithServer, user]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    if (user) void syncCartWithServer([], user);
  }, [syncCartWithServer, user]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        notify('পছন্দের তালিকায় সংরক্ষণ করতে অনুগ্রহ করে লগইন করুন।', 'info');
        return;
      }
      try {
        const { data } = await api.post('/wishlist/toggle', { productId });
        setWishlistIds(data.productIds || []);
        notify(data.added ? 'পছন্দের তালিকায় যুক্ত হয়েছে।' : 'পছন্দের তালিকা থেকে সরানো হয়েছে।', 'info');
      } catch (err) {
        notify(extractErrorMessage(err), 'error');
      }
    },
    [notify, user]
  );

  const recordRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      try {
        localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        categories,
        banners,
        settings,
        featuredProducts,
        bestSellers,
        newArrivals,
        trendingProducts,
        verifiedReviews,
        bootstrapLoading,
        cart,
        cartCount,
        cartSubtotal,
        cartOpen,
        setCartOpen,
        wishlistIds,
        recentlyViewedIds,
        recordRecentlyViewed,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        toggleWishlist,
        loginWithSession,
        updateUserSession,
        refreshUser,
        logout,
        refreshBootstrap,
        notify,
        confirmAction,
      }}
    >
      {children}

      {/* Accessible Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0 no-print"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-transform duration-200 ${
              toast.type === 'error'
                ? 'bg-[#FFF5F5] border-red-200 text-red-900'
                : toast.type === 'info'
                ? 'bg-[#FFFEFA] border-[#D8D0C0] text-[#292929]'
                : 'bg-[#254B38] border-[#1A3828] text-[#FFFEFA]'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>

      {/* Confirmation Modal */}
      {confirmState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print">
          <div className="w-full max-w-md rounded-xl bg-[#FFFEFA] border border-[#E5DEC9] p-6 shadow-xl">
            <h3 className="font-display text-xl font-semibold text-[#292929]">
              {confirmState.title}
            </h3>
            <p className="mt-2 text-sm text-[#575757] leading-relaxed">
              {confirmState.message}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 text-sm font-medium text-[#575757] hover:text-[#292929] rounded-lg border border-[#E5DEC9] transition-colors"
              >
                বাতিল করুন
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmState.onConfirm();
                    setConfirmState(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className={`px-4 py-2 text-sm font-semibold rounded-lg text-white transition-colors ${
                  confirmState.danger
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#254B38] hover:bg-[#1C3A2B]'
                }`}
              >
                {confirmBusy ? 'অপেক্ষা করুন...' : confirmState.confirmLabel || 'নিশ্চিত করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
