import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Bell,
  Heart,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  api,
  extractErrorMessage,
  formatBDT,
  formatDate,
  getDeliveryChargeLabel,
  ORDER_STATUS_BN,
  PAYMENT_METHOD_BN,
  PAYMENT_STATUS_BN,
  toBnDigits,
} from '../lib/api';
import { BANGLADESH_DIVISIONS } from '../lib/bdGeo';
import type { NotificationItem, Order } from '../types';

type DashTab = 'overview' | 'orders' | 'addresses' | 'reviews' | 'notifications' | 'profile';

interface UserReviewRow {
  id: string;
  productName: string;
  productSlug: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export function CustomerDashboardPage() {
  const { user, logout, refreshUser, wishlistIds, notify } = useStore();
  const [tab, setTab] = useState<DashTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reviews, setReviews] = useState<UserReviewRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [addrForm, setAddrForm] = useState({
    label: 'বাসা',
    recipientName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    area: '',
    city: 'ঢাকা',
    district: 'ঢাকা',
    postalCode: '1205',
    isDefault: true,
  });

  const divisionObj =
    BANGLADESH_DIVISIONS.find((d) => d.name === addrForm.city) || BANGLADESH_DIVISIONS[0];

  const loadDashboardData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [ordRes, notifRes, revRes] = await Promise.all([
        api.get('/orders/my'),
        api.get('/notifications'),
        api.get('/reviews/my'),
      ]);
      setOrders(ordRes.data.orders || []);
      setNotifications(notifRes.data.notifications || []);
      setReviews(revRes.data.reviews || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  // Keep Delivery Pending orders updated automatically in real time
  useEffect(() => {
    if (!user) return;
    const hasPending = orders.some(
      (o) => o.deliveryChargeStatus === 'Pending' || o.deliveryChargeStatus === 'Rejected'
    );
    if (!hasPending) return;
    const timer = setInterval(() => {
      api
        .get('/orders/my')
        .then(({ data }) => {
          if (Array.isArray(data?.orders)) setOrders(data.orders);
        })
        .catch(() => {
          // ignore
        });
    }, 6000);
    return () => clearInterval(timer);
  }, [orders, user]);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', { name: profileName, phone: profilePhone });
      await refreshUser();
      notify('প্রোফাইলের তথ্য হালনাগাদ হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/addresses', addrForm);
      await refreshUser();
      setAddrForm({ ...addrForm, street: '', area: '' });
      notify('নতুন ঠিকানা সংরক্ষণ করা হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await api.delete(`/auth/addresses/${id}`);
      await refreshUser();
      notify('ঠিকানাটি মুছে ফেলা হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleMarkNotificationsRead = async () => {
    await api.put('/notifications/read');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DFD1]">
        <div>
          <p className="text-xs font-semibold text-[#795548]">আমার অ্যাকাউন্ট</p>
          <h1 className="font-display text-3xl font-bold text-[#292929]">
            স্বাগতম, {user.name}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <Link
              to="/admin"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D9A441] text-[#1C3326]"
            >
              অ্যাডমিন প্যানেলে যান
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#D8D0C0] hover:border-red-300 hover:text-red-700"
          >
            <LogOut className="w-3.5 h-3.5" />
            লগআউট
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-1">
          {(
            [
              { id: 'overview', label: 'একনজরে ও পয়েন্ট', icon: UserIcon },
              { id: 'orders', label: `আমার অর্ডার (${toBnDigits(orders.length)})`, icon: Package },
              { id: 'addresses', label: `সংরক্ষিত ঠিকানা (${toBnDigits(user.addresses.length)})`, icon: MapPin },
              { id: 'reviews', label: `আমার রিভিউ (${toBnDigits(reviews.length)})`, icon: Star },
              { id: 'notifications', label: `নোটিফিকেশন (${toBnDigits(unreadCount)})`, icon: Bell },
              { id: 'profile', label: 'প্রোফাইল ও পাসওয়ার্ড', icon: KeyRound },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-[#254B38] text-[#FFFEFA]'
                    : 'text-[#3B3934] hover:bg-[#F7F2E8]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <Link
            to="/wishlist"
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#3B3934] hover:bg-[#F7F2E8]"
          >
            <Heart className="w-4 h-4 shrink-0" />
            <span>পছন্দের তালিকা ({toBnDigits(wishlistIds.length)})</span>
          </Link>
        </aside>

        <section className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] p-5">
                  <p className="text-xs text-[#6B665D]">লয়্যালটি পয়েন্ট</p>
                  <p className="mt-1 font-mono-num text-2xl font-bold text-[#254B38]">
                    {toBnDigits(user.loyaltyPoints)} পয়েন্ট
                  </p>
                  <p className="mt-1 text-[11px] text-[#57544D]">চেকআউটে ১ পয়েন্ট = ১ টাকা ছাড়</p>
                </div>
                <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-5">
                  <p className="text-xs text-[#6B665D]">মোট অর্ডার</p>
                  <p className="mt-1 font-mono-num text-2xl font-bold text-[#292929]">
                    {toBnDigits(orders.length)}টি
                  </p>
                </div>
                <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-5">
                  <p className="text-xs text-[#6B665D]">আপনার রেফারেল কোড</p>
                  <p className="mt-1 font-mono-num text-2xl font-bold text-[#795548]">
                    {user.referralCode}
                  </p>
                  <p className="mt-1 text-[11px] text-[#57544D]">বন্ধু যুক্ত হলেই ১০০ বোনাস পয়েন্ট</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6">
                <h2 className="font-display text-xl font-bold text-[#292929]">সাম্প্রতিক অর্ডারসমূহ</h2>
                {loading ? (
                  <p className="mt-4 text-xs text-[#6B665D]">অর্ডার লোড হচ্ছে...</p>
                ) : orders.length === 0 ? (
                  <p className="mt-4 text-sm text-[#57544D]">
                    এখনো কোনো অর্ডার করা হয়নি।{' '}
                    <Link to="/shop" className="text-[#254B38] font-semibold underline">
                      কেনাকাটা শুরু করুন
                    </Link>
                    ।
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#EFEAE0]">
                    {orders.slice(0, 4).map((o) => (
                      <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <Link to={`/orders/${o.id}`} className="font-mono-num font-semibold text-[#254B38] hover:underline">
                            {o.orderNumber}
                          </Link>
                          <p className="text-[#6B665D]">
                            {formatDate(o.createdAt)} · {toBnDigits(o.items.length)}টি পণ্য
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          {o.deliveryChargeStatus && o.deliveryChargeStatus !== 'Not Required' && (
                            <span
                              className={`px-2 py-0.5 rounded-md font-semibold text-[11px] border ${
                                o.deliveryChargeStatus === 'Approved'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-red-50 text-red-700 border-red-200'
                              }`}
                            >
                              {getDeliveryChargeLabel(o.deliveryChargeStatus)}
                            </span>
                          )}
                          <span className="font-medium text-[#292929]">
                            {ORDER_STATUS_BN[o.orderStatus] || o.orderStatus}
                          </span>
                          <span className="font-mono-num font-bold text-[#292929]">
                            {formatBDT(o.grandTotal)}
                          </span>
                          <Link to={`/orders/${o.id}`} className="text-[#254B38] font-semibold hover:underline">
                            বিস্তারিত
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6">
              <h2 className="font-display text-xl font-bold text-[#292929]">আমার সব অর্ডার</h2>
              <div className="mt-4 divide-y divide-[#EFEAE0]">
                {orders.map((o) => (
                  <div key={o.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-mono-num text-sm font-bold text-[#254B38]">{o.orderNumber}</p>
                      <p className="text-xs text-[#57544D] mt-0.5">
                        {formatDate(o.createdAt)} · {PAYMENT_METHOD_BN[o.paymentMethod]} (
                        {PAYMENT_STATUS_BN[o.paymentStatus]}) · অবস্থা:{' '}
                        {ORDER_STATUS_BN[o.orderStatus] || o.orderStatus}
                      </p>
                      {o.deliveryChargeStatus && o.deliveryChargeStatus !== 'Not Required' && (
                        <span
                          className={`inline-block mt-1.5 px-2.5 py-0.5 rounded-md font-semibold text-[11px] border ${
                            o.deliveryChargeStatus === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {getDeliveryChargeLabel(o.deliveryChargeStatus)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-sm font-bold text-[#292929]">
                        {formatBDT(o.grandTotal)}
                      </span>
                      <Link
                        to={`/orders/${o.id}`}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white"
                      >
                        ট্র্যাক ও ইনভয়েস
                      </Link>
                    </div>
                  </div>
                ))}
                {orders.length === 0 && (
                  <p className="py-6 text-sm text-[#6B665D]">আপনার এখনো কোনো অর্ডার নেই।</p>
                )}
              </div>
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {user.addresses.map((addr) => (
                  <div key={addr.id} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-4 flex justify-between gap-3">
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-[#292929]">
                        {addr.label} {addr.isDefault ? '· মূল ঠিকানা' : ''}
                      </p>
                      <p>{addr.recipientName} · {addr.phone}</p>
                      <p className="text-[#57544D]">
                        {addr.street}, {addr.area}, {addr.district}, {addr.city} - {addr.postalCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      aria-label="ঠিকানা মুছুন"
                      className="text-[#8E887D] hover:text-red-700 self-start"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddAddress} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#292929]">নতুন ঠিকানা যোগ করুন</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    placeholder="ঠিকানার নাম (বাসা / অফিস)"
                    className="rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addrForm.recipientName}
                    onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })}
                    placeholder="প্রাপকের নাম"
                    className="rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    required
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    placeholder="মোবাইল নম্বর (017XXXXXXXX)"
                    className="rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs font-mono-num"
                  />
                  <input
                    type="text"
                    required
                    value={addrForm.street}
                    onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                    placeholder="বাসা / রোড / ফ্ল্যাট"
                    className="rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
                  />
                  <select
                    value={addrForm.city}
                    onChange={(e) => {
                      const nextDiv = e.target.value;
                      const found = BANGLADESH_DIVISIONS.find((d) => d.name === nextDiv);
                      setAddrForm({
                        ...addrForm,
                        city: nextDiv,
                        district: found?.districts[0] || nextDiv,
                      });
                    }}
                    className="rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-xs"
                  >
                    {BANGLADESH_DIVISIONS.map((d) => (
                      <option key={d.name} value={d.name}>
                        বিভাগ: {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={addrForm.district}
                    onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })}
                    className="rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-xs"
                  >
                    {divisionObj.districts.map((dist) => (
                      <option key={dist} value={dist}>
                        জেলা: {dist}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={addrForm.area}
                    onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
                    placeholder="এলাকা / থানা"
                    className="rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={addrForm.postalCode}
                    onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                    placeholder="পোস্ট কোড"
                    className="rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs font-mono-num"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-white"
                >
                  ঠিকানা সংরক্ষণ করুন
                </button>
              </form>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#292929]">আমার লেখা রিভিউসমূহ</h2>
              {reviews.length === 0 ? (
                <p className="text-sm text-[#6B665D]">আপনি এখনো কোনো পণ্যে রিভিউ লিখেননি।</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="pb-4 border-b border-[#EFEAE0] last:border-b-0 text-xs">
                    <Link to={`/product/${r.productSlug}`} className="font-semibold text-[#254B38] hover:underline">
                      {r.productName}
                    </Link>
                    <p className="font-semibold text-[#292929] mt-1">
                      {r.title} ({toBnDigits(r.rating)}★)
                    </p>
                    <p className="text-[#57544D] mt-0.5">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#292929]">নোটিফিকেশন</h2>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkNotificationsRead}
                    className="text-xs font-semibold text-[#254B38] hover:underline"
                  >
                    সবগুলো পড়া হয়েছে হিসেবে চিহ্নিত করুন
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#6B665D]">এখনো কোনো নোটিফিকেশন নেই।</p>
              ) : (
                <div className="divide-y divide-[#EFEAE0]">
                  {notifications.map((n) => (
                    <div key={n.id} className="py-3 text-xs">
                      <p className={`font-semibold ${n.isRead ? 'text-[#57544D]' : 'text-[#292929]'}`}>
                        {n.title}
                      </p>
                      <p className="text-[#57544D] mt-0.5">{n.message}</p>
                      <p className="text-[11px] text-[#8E887D] mt-1">{formatDate(n.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <form onSubmit={handleUpdateProfile} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-[#292929]">ব্যক্তিগত তথ্য</h2>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">পূর্ণ নাম</label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">মোবাইল নম্বর</label>
                  <input
                    type="tel"
                    required
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-white">
                  তথ্য সংরক্ষণ করুন
                </button>
              </form>

              <form onSubmit={handleChangePassword} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-[#292929]">পাসওয়ার্ড পরিবর্তন</h2>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">বর্তমান পাসওয়ার্ড</label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">নতুন পাসওয়ার্ড</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
                  />
                </div>
                <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg border border-[#254B38] text-[#254B38]">
                  পাসওয়ার্ড আপডেট করুন
                </button>
              </form>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
