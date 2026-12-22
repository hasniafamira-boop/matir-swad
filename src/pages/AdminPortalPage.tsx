import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Boxes,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  RefreshCw,
  Settings,
  ShoppingCart,
  Tag,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage, formatBDT, formatDate, ORDER_STATUS_BN, toBnDigits } from '../lib/api';
import {
  AdminCategoriesModule,
  AdminInventoryModule,
  AdminOrdersModule,
  AdminProductsModule,
} from '../components/admin/AdminCommerceModules';
import {
  AdminContentModule,
  AdminCouponsModule,
  AdminCustomersModule,
  AdminSettingsModule,
} from '../components/admin/AdminOperationsModules';
import type { Banner, Category, Coupon, Order, Product, ProductBatch, ProductQuestion, StoreSettings } from '../types';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'coupons'
  | 'content'
  | 'settings';

export function AdminPortalPage() {
  const { user, loginWithSession, logout, notify } = useStore();
  const [adminStatus, setAdminStatus] = useState<{ hasAdmin: boolean; envPasscodeConfigured: boolean } | null>(null);
  const [claimForm, setClaimForm] = useState({ name: '', email: '', phone: '', password: '', passcode: '' });
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [chartPeriod, setChartPeriod] = useState<'monthly' | 'weekly'>('monthly');
  const [loading, setLoading] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [dashboard, setDashboard] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [inventory, setInventory] = useState<any[]>([]);
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [customers, setCustomers] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [messages, setMessages] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [questions, setQuestions] = useState<ProductQuestion[]>([]);

  useEffect(() => {
    api
      .get('/auth/admin-status')
      .then(({ data }) => setAdminStatus(data))
      .catch(() => setAdminStatus({ hasAdmin: true, envPasscodeConfigured: false }));
  }, []);

  const loadAllAdminData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const [dashRes, prodRes, catRes, ordRes, invRes, custRes, coupRes, contRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/products?limit=100'),
        api.get('/admin/categories'),
        api.get('/admin/orders'),
        api.get('/admin/inventory'),
        api.get('/admin/customers'),
        api.get('/admin/coupons'),
        api.get('/admin/content'),
      ]);
      setDashboard(dashRes.data);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
      setOrders(ordRes.data.orders || []);
      setInventory(invRes.data.items || []);
      setBatches(invRes.data.batches || []);
      setCustomers(custRes.data.customers || []);
      setCoupons(coupRes.data.coupons || []);
      setBanners(contRes.data.banners || []);
      setSettings(contRes.data.settings || null);
      setMessages(contRes.data.messages || []);
      setSubscribers(contRes.data.subscribers || []);
      setQuestions(contRes.data.questions || []);
    } catch (err) {
      notify(extractErrorMessage(err, 'অ্যাডমিন প্যানেলের তথ্য লোড করা যায়নি।'), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, user]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  // Keep admin order approvals & dashboard synced in near real time
  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    if (tab !== 'orders' && tab !== 'overview') return;
    const timer = setInterval(() => {
      Promise.all([api.get('/admin/dashboard'), api.get('/admin/orders')])
        .then(([dashRes, ordRes]) => {
          setDashboard(dashRes.data);
          setOrders(ordRes.data.orders || []);
        })
        .catch(() => {
          // ignore transient poll failure
        });
    }, 8000);
    return () => clearInterval(timer);
  }, [tab, user]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const { data } = await api.post('/auth/claim-admin', claimForm);
      await loginWithSession(data.token, data.user);
      notify('প্রথম অ্যাডমিন অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const { data } = await api.post('/auth/login', loginForm);
      if (data.user.role !== 'admin') {
        notify('এই অ্যাকাউন্টটিতে অ্যাডমিন অনুমোদন নেই।', 'error');
        return;
      }
      await loginWithSession(data.token, data.user);
      notify('অ্যাডমিন প্যানেলে স্বাগতম।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <main className="min-h-screen bg-[#F7F2E8] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-7 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-4">
            <div>
              <p className="text-xs font-semibold text-[#7A593E]">মাটির স্বাদ পরিচালনা</p>
              <h1 className="font-display text-2xl font-bold text-[#292929] mt-0.5">
                {adminStatus && !adminStatus.hasAdmin ? 'প্রথম অ্যাডমিন অ্যাকাউন্ট তৈরি' : 'অ্যাডমিন প্যানেল লগইন'}
              </h1>
            </div>
            <Link to="/" className="text-xs font-semibold text-[#254B38] hover:underline">
              দোকানে ফিরুন
            </Link>
          </div>

          {user && user.role !== 'admin' && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
              <p>আপনি বর্তমানে ক্রেতা অ্যাকাউন্ট ({user.email}) দিয়ে লগইন আছেন। অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করতে প্রথমে লগআউট করুন।</p>
              <button type="button" onClick={logout} className="font-semibold underline text-red-800">
                লগআউট করুন
              </button>
            </div>
          )}

          {adminStatus && !adminStatus.hasAdmin ? (
            <form onSubmit={handleClaimAdmin} className="space-y-3 text-xs">
              <p className="text-[#595959] leading-relaxed">
                দোকানের কোনো অ্যাডমিন অ্যাকাউন্ট এখনো সেটআপ করা হয়নি। নিচের ফর্ম পূরণ করে মূল অ্যাডমিন অ্যাকাউন্ট তৈরি করুন।
              </p>
              <input
                required
                value={claimForm.name}
                onChange={(e) => setClaimForm({ ...claimForm, name: e.target.value })}
                placeholder="অ্যাডমিনের পূর্ণ নাম"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm text-[#292929] focus:border-[#254B38] focus:outline-none"
              />
              <input
                type="email"
                required
                value={claimForm.email}
                onChange={(e) => setClaimForm({ ...claimForm, email: e.target.value })}
                placeholder="admin@matirswad.com.bd"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm text-[#292929] focus:border-[#254B38] focus:outline-none"
              />
              <input
                type="tel"
                value={claimForm.phone}
                onChange={(e) => setClaimForm({ ...claimForm, phone: e.target.value })}
                placeholder="মোবাইল নম্বর (০১৭XXXXXXXX)"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm text-[#292929] focus:border-[#254B38] focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={8}
                value={claimForm.password}
                onChange={(e) => setClaimForm({ ...claimForm, password: e.target.value })}
                placeholder="পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm text-[#292929] focus:border-[#254B38] focus:outline-none"
              />
              {adminStatus.envPasscodeConfigured && (
                <input
                  type="password"
                  required
                  value={claimForm.passcode}
                  onChange={(e) => setClaimForm({ ...claimForm, passcode: e.target.value })}
                  placeholder="সার্ভার অ্যাডমিন পাসকোড"
                  className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm text-[#292929] focus:border-[#254B38] focus:outline-none"
                />
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-xl bg-[#254B38] text-white font-semibold text-sm hover:bg-[#1C3A2B] transition-colors disabled:opacity-60"
              >
                {authBusy ? 'তৈরি হচ্ছে...' : 'অ্যাডমিন অ্যাকাউন্ট তৈরি ও প্রবেশ'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-3 text-xs">
              <input
                type="email"
                required
                value={loginForm.email}
                onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                placeholder="অ্যাডমিন ইমেইল"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm text-[#292929] focus:border-[#254B38] focus:outline-none"
              />
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="পাসওয়ার্ড"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm text-[#292929] focus:border-[#254B38] focus:outline-none"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-xl bg-[#254B38] text-white font-semibold text-sm hover:bg-[#1C3A2B] transition-colors disabled:opacity-60"
              >
                {authBusy ? 'প্রবেশ করছে...' : 'অ্যাডমিন প্যানেলে প্রবেশ করুন'}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'overview', label: 'একনজরে', icon: LayoutDashboard },
    {
      id: 'orders',
      label: 'অর্ডার ব্যবস্থাপনা',
      icon: ShoppingCart,
      badge: Math.max(dashboard?.metrics?.pendingOrders || 0, dashboard?.metrics?.pendingDeliveryApprovals || 0),
    },
    { id: 'products', label: 'পণ্য তালিকা', icon: Package },
    { id: 'categories', label: 'ক্যাটাগরি', icon: FolderTree },
    { id: 'inventory', label: 'স্টক ও ব্যাচ', icon: Boxes, badge: dashboard?.metrics?.lowStockCount || 0 },
    { id: 'customers', label: 'ক্রেতা তালিকা', icon: Users },
    { id: 'coupons', label: 'কুপন ও ছাড়', icon: Tag },
    { id: 'content', label: 'ব্যানার ও প্রশ্নোত্তর', icon: MessageSquare },
    { id: 'settings', label: 'অ্যাকাউন্ট ও ওয়েবসাইট সেটিংস', icon: Settings },
  ];

  const activeNav = navItems.find((n) => n.id === tab);

  return (
    <div className="min-h-screen bg-[#F7F2E8]/60 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#1B3729] text-[#E6ECE8] shrink-0 flex flex-col justify-between no-print">
        <div>
          <div className="px-6 py-5 border-b border-[#2C523E]">
            <Link to="/" className="font-display text-xl font-bold text-[#FFFEFA] block">
              মাটির স্বাদ
            </Link>
            <p className="text-[11px] text-[#D9A441] mt-0.5 font-medium">অ্যাডমিন ও বিক্রয় ব্যবস্থাপনা</p>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tab === item.id
                      ? 'bg-[#254B38] text-[#FFFEFA] shadow-xs border border-[#3B6B52]'
                      : 'text-[#C2D1C8] hover:bg-[#254B38]/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0 text-[#D9A441]" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#D9A441] text-[#1B3729] font-bold text-[10px]">
                      {toBnDigits(item.badge)}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-[#2C523E] space-y-2.5 text-xs">
          <div>
            <p className="text-[#FFFEFA] font-semibold truncate">{user.name}</p>
            <p className="text-[11px] text-[#A8BCB0] truncate">{user.email}</p>
          </div>
          <div className="flex items-center justify-between pt-1">
            <Link to="/" className="text-[#D9A441] hover:underline font-medium">মূল ওয়েবসাইট দেখুন</Link>
            <button type="button" onClick={logout} className="inline-flex items-center gap-1 text-[#C2D1C8] hover:text-white">
              <LogOut className="w-3.5 h-3.5" /> লগআউট
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-[#FFFEFA] border-b border-[#E5DEC9] px-6 py-4 flex items-center justify-between gap-4 no-print">
          <div className="text-xs text-[#666666] flex items-center gap-2">
            <span>অ্যাডমিন প্যানেল</span>
            <span>/</span>
            <span className="font-semibold text-[#292929]">{activeNav?.label}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#D8D0C0] bg-white text-[#292929] hover:border-[#254B38] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'হালনাগাদ হচ্ছে...' : 'তথ্য রিফ্রেশ'}
            </button>
            <Link
              to="/"
              className="lg:hidden px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#254B38] text-white"
            >
              দোকান
            </Link>
          </div>
        </header>

        <main className="p-5 sm:p-7 lg:p-8 flex-1">
          {tab === 'overview' && dashboard && (
            <div className="space-y-7">
              {/* 6 KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: 'মোট বিক্রি', val: formatBDT(dashboard.metrics.totalRevenue), accent: 'border-l-4 border-l-[#254B38]' },
                  { label: 'মোট অর্ডার', val: `${toBnDigits(dashboard.metrics.totalOrders)} টি`, accent: 'border-l-4 border-l-[#D9A441]' },
                  { label: 'অপেক্ষমাণ অর্ডার', val: `${toBnDigits(dashboard.metrics.pendingOrders)} টি`, accent: '' },
                  { label: 'ডেলিভারি সম্পন্ন', val: `${toBnDigits(dashboard.metrics.deliveredOrders)} টি`, accent: '' },
                  { label: 'নিবন্ধিত ক্রেতা', val: `${toBnDigits(dashboard.metrics.totalCustomers)} জন`, accent: '' },
                  { label: 'সক্রিয় পণ্য', val: `${toBnDigits(dashboard.metrics.totalProducts)} টি`, accent: '' },
                ].map((kpi) => (
                  <div key={kpi.label} className={`rounded-xl border border-[#E5DEC9] bg-[#FFFEFA] p-4 shadow-2xs ${kpi.accent}`}>
                    <p className="text-xs text-[#666666]">{kpi.label}</p>
                    <p className="mt-1.5 text-lg sm:text-xl font-bold text-[#292929]">
                      {kpi.val}
                    </p>
                  </div>
                ))}
              </div>

              {/* Sales Analytics Chart */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#292929]">
                      বিক্রয় বিশ্লেষণ
                    </h2>
                    <p className="text-xs text-[#666666] mt-0.5">প্রকৃত অর্ডার থেকে অর্জিত আয়ের হিসাব (বাংলাদেশি টাকা ৳)</p>
                  </div>
                  <div className="inline-flex rounded-xl border border-[#E5DEC9] bg-[#F7F2E8]/60 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setChartPeriod('monthly')}
                      className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors ${
                        chartPeriod === 'monthly' ? 'bg-[#254B38] text-white' : 'text-[#555555]'
                      }`}
                    >
                      মাসিক বিক্রয়
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartPeriod('weekly')}
                      className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors ${
                        chartPeriod === 'weekly' ? 'bg-[#254B38] text-white' : 'text-[#555555]'
                      }`}
                    >
                      সাপ্তাহিক বিক্রয়
                    </button>
                  </div>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartPeriod === 'monthly' ? dashboard.monthlySales : dashboard.weeklySales}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFE8D8" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#555555' }} />
                      <YAxis
                        tick={{ fontSize: 12, fill: '#555555' }}
                        tickFormatter={(val: number) => `৳${toBnDigits(val)}`}
                      />
                      <Tooltip
                        formatter={(value) => [formatBDT(Number(value ?? 0)), 'বিক্রি']}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E5DEC9',
                          backgroundColor: '#FFFEFA',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="revenue" fill="#254B38" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Low Stock, Best Sellers & Recent Orders */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#D9A441]" />
                      <h3 className="font-semibold text-sm text-[#292929]">
                        কম স্টক সতর্কতা ({toBnDigits(dashboard.lowStockProducts.length)})
                      </h3>
                    </div>
                    <button type="button" onClick={() => setTab('inventory')} className="text-xs font-semibold text-[#254B38] hover:underline">
                      স্টক ব্যবস্থাপনা
                    </button>
                  </div>
                  {dashboard.lowStockProducts.length === 0 ? (
                    <p className="text-xs text-[#666666] py-3">সব পণ্যের পর্যাপ্ত স্টক রয়েছে।</p>
                  ) : (
                    <div className="divide-y divide-[#F0EAE0] text-xs">
                      {dashboard.lowStockProducts.map((item: { variantId: string; productName: string; weightLabel: string; stock: number }) => (
                        <div key={item.variantId} className="py-2.5 flex justify-between gap-2">
                          <span className="text-[#292929]">{item.productName} ({item.weightLabel})</span>
                          <span className="font-semibold text-red-700 shrink-0">বাকি {toBnDigits(item.stock)} টি</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-sm text-[#292929]">সর্বাধিক বিক্রিত পণ্য</h3>
                    <button type="button" onClick={() => setTab('products')} className="text-xs font-semibold text-[#254B38] hover:underline">
                      সব পণ্য দেখুন
                    </button>
                  </div>
                  <div className="divide-y divide-[#F0EAE0] text-xs">
                    {dashboard.bestSellingProducts.map((item: { id: string; name: string; soldCount: number; minPrice: number }) => (
                      <div key={item.id} className="py-2.5 flex justify-between gap-2">
                        <span className="font-medium text-[#292929] truncate">{item.name}</span>
                        <span className="text-[#254B38] font-semibold shrink-0">
                          {item.soldCount > 0 ? `${toBnDigits(item.soldCount)}টি বিক্রি · ` : ''}{formatBDT(item.minPrice)} থেকে
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent Orders Preview */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-sm text-[#292929]">সাম্প্রতিক অর্ডারসমূহ</h3>
                  <button type="button" onClick={() => setTab('orders')} className="text-xs font-semibold text-[#254B38] hover:underline">
                    সব অর্ডার পরিচালনা
                  </button>
                </div>
                {(!dashboard.recentOrders || dashboard.recentOrders.length === 0) ? (
                  <p className="text-xs text-[#666666] py-4 text-center">এখনো কোনো অর্ডার আসেনি।</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#EFE8D8] text-[#666666]">
                        <tr>
                          <th className="py-2 pr-4">অর্ডার নং</th>
                          <th className="py-2 pr-4">ক্রেতা</th>
                          <th className="py-2 pr-4">তারিখ</th>
                          <th className="py-2 pr-4">অবস্থা</th>
                          <th className="py-2 text-right">মোট বিল</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE0]">
                        {dashboard.recentOrders.map((ord: Order) => (
                          <tr key={ord.id}>
                            <td className="py-2.5 pr-4 font-semibold text-[#254B38]">{ord.orderNumber}</td>
                            <td className="py-2.5 pr-4 text-[#292929]">{ord.customerName}</td>
                            <td className="py-2.5 pr-4 text-[#666666]">{formatDate(ord.createdAt)}</td>
                            <td className="py-2.5 pr-4">
                              <span className="px-2 py-0.5 rounded-md bg-[#F7F2E8] text-[#254B38] font-medium">
                                {ORDER_STATUS_BN[ord.orderStatus] || ord.orderStatus}
                              </span>
                            </td>
                            <td className="py-2.5 text-right font-semibold text-[#292929]">{formatBDT(ord.grandTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'products' && (
            <AdminProductsModule products={products} categories={categories} onRefresh={loadAllAdminData} />
          )}
          {tab === 'categories' && (
            <AdminCategoriesModule categories={categories} onRefresh={loadAllAdminData} />
          )}
          {tab === 'orders' && (
            <AdminOrdersModule orders={orders} onRefresh={loadAllAdminData} />
          )}
          {tab === 'inventory' && (
            <AdminInventoryModule products={products} inventory={inventory} batches={batches} onRefresh={loadAllAdminData} />
          )}
          {tab === 'customers' && (
            <AdminCustomersModule customers={customers} onRefresh={loadAllAdminData} />
          )}
          {tab === 'coupons' && (
            <AdminCouponsModule coupons={coupons} onRefresh={loadAllAdminData} />
          )}
          {tab === 'content' && (
            <AdminContentModule banners={banners} messages={messages} subscribers={subscribers} questions={questions} onRefresh={loadAllAdminData} />
          )}
          {tab === 'settings' && settings && (
            <AdminSettingsModule settings={settings} onRefresh={loadAllAdminData} />
          )}
        </main>
      </div>
    </div>
  );
}
