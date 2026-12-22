import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { api, extractErrorMessage, formatBDT, formatDate, toBnDigits } from '../../lib/api';
import type { Banner, Coupon, ProductQuestion, StoreSettings } from '../../types';

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  isBlocked: boolean;
  loyaltyPoints: number;
  orderCount: number;
  totalSpent: number;
  createdAt: string;
}

interface ContactMessageRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  inquiryType: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  createdAt: string;
}

export function AdminCustomersModule({
  customers,
  onRefresh,
}: {
  customers: CustomerRow[];
  onRefresh: () => Promise<void>;
}) {
  const { notify } = useStore();
  const [search, setSearch] = useState('');

  const filtered = customers.filter(
    (c) => !search.trim() || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold text-[#292929]">
          নিবন্ধিত ক্রেতা ({toBnDigits(filtered.length)} জন)
        </h2>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="নাম, ইমেইল বা ফোন নম্বর খুঁজুন..."
          className="rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2 text-xs"
        />
      </div>

      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F2E8] border-b border-[#E5DEC9] text-[#555555]">
            <tr>
              <th className="py-3 px-4 font-semibold">ক্রেতার নাম ও ইমেইল</th>
              <th className="py-3 px-4 font-semibold">মোবাইল নম্বর</th>
              <th className="py-3 px-4 text-right font-semibold">অর্ডার</th>
              <th className="py-3 px-4 text-right font-semibold">মোট ক্রয়</th>
              <th className="py-3 px-4 text-right font-semibold">লয়্যালটি পয়েন্ট</th>
              <th className="py-3 px-4 text-right font-semibold">অ্যাকাউন্ট অবস্থা</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-[#F7F2E8]/40">
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#292929]">{c.name}</p>
                  <p className="text-[#666666]">{c.email}</p>
                </td>
                <td className="py-3 px-4 text-[#292929]">{c.phone}</td>
                <td className="py-3 px-4 text-right">{toBnDigits(c.orderCount)} টি</td>
                <td className="py-3 px-4 text-right font-semibold text-[#292929]">{formatBDT(c.totalSpent)}</td>
                <td className="py-3 px-4 text-right">{toBnDigits(c.loyaltyPoints)}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.put(`/admin/customers/${c.id}/toggle-block`);
                      await onRefresh();
                      notify(c.isBlocked ? `${c.name}-এর অ্যাকাউন্ট সচল করা হয়েছে।` : `${c.name}-এর অ্যাকাউন্ট ব্লক করা হয়েছে।`);
                    }}
                    className={`px-3 py-1 rounded-lg border font-semibold ${
                      c.isBlocked ? 'border-red-300 text-red-700 bg-red-50' : 'border-[#254B38] text-[#254B38] bg-[#F7F2E8]'
                    }`}
                  >
                    {c.isBlocked ? 'ব্লককৃত (সচল করুন)' : 'সচল (ব্লক করুন)'}
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#666666]">
                  এখনো কোনো নিবন্ধিত ক্রেতা নেই।
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminCouponsModule({
  coupons,
  onRefresh,
}: {
  coupons: Coupon[];
  onRefresh: () => Promise<void>;
}) {
  const { notify } = useStore();
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState(10);
  const [minPurchaseAmount, setMinPurchaseAmount] = useState(500);
  const [usageLimit] = useState(100);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/coupons', {
        code,
        description,
        discountType,
        discountValue,
        minPurchaseAmount,
        usageLimit,
      });
      setCode('');
      setDescription('');
      await onRefresh();
      notify('নতুন কুপন কোড তৈরি হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-[#292929]">
        কুপন ও ছাড় ব্যবস্থাপনা
      </h2>

      <form onSubmit={handleCreate} className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="কুপন কোড (যেমন EID20)"
          className="rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 uppercase"
        />
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
          className="rounded-xl border border-[#D8D0C0] px-3 py-2 bg-white"
        >
          <option value="percentage">শতাংশ ছাড় (%)</option>
          <option value="fixed">নির্দিষ্ট টাকা (৳)</option>
        </select>
        <input
          type="number"
          min={1}
          required
          value={discountValue}
          onChange={(e) => setDiscountValue(Number(e.target.value))}
          placeholder="ছাড়ের পরিমাণ"
          className="rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
        />
        <input
          type="number"
          min={0}
          value={minPurchaseAmount}
          onChange={(e) => setMinPurchaseAmount(Number(e.target.value))}
          placeholder="সর্বনিম্ন অর্ডার ৳"
          className="rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="সংক্ষিপ্ত বিবরণ"
          className="rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
        />
        <button type="submit" className="rounded-xl bg-[#254B38] text-white font-semibold px-4 py-2 hover:bg-[#1C3A2B]">
          কুপন তৈরি করুন
        </button>
      </form>

      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] divide-y divide-[#EFE8D8]">
        {coupons.map((c) => (
          <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <p className="text-sm font-bold text-[#254B38]">
                {c.code} · {c.discountType === 'percentage' ? `${toBnDigits(c.discountValue)}% ছাড়` : `${formatBDT(c.discountValue)} ছাড়`}
              </p>
              <p className="text-[#555555] mt-0.5">
                {c.description} · সর্বনিম্ন ক্রয় {formatBDT(c.minPurchaseAmount)} · ব্যবহৃত {toBnDigits(c.usedCount)}/{toBnDigits(c.usageLimit)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await api.put(`/admin/coupons/${c.id}`, { isActive: !c.isActive });
                  await onRefresh();
                  notify('কুপনের অবস্থা পরিবর্তিত হয়েছে।');
                }}
                className={`px-3 py-1 rounded-lg border font-semibold ${
                  c.isActive ? 'border-[#254B38] text-[#254B38] bg-[#F7F2E8]' : 'border-[#D8D0C0] text-[#777777]'
                }`}
              >
                {c.isActive ? 'সক্রিয়' : 'বন্ধ'}
              </button>
              <button
                type="button"
                aria-label="কুপন মুছুন"
                onClick={async () => {
                  await api.delete(`/admin/coupons/${c.id}`);
                  await onRefresh();
                  notify('কুপন মুছে ফেলা হয়েছে।');
                }}
                className="text-red-700 p-1.5 rounded-lg hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const BANNER_PLACEMENT_BN: Record<string, string> = {
  hero: 'হিরো ব্যানার',
  announcement: 'ঘোষণা বার',
  seasonal: 'মৌসুমি সংগ্রহ',
};

const INQUIRY_STATUS_BN: Record<string, string> = {
  new: 'নতুন',
  in_progress: 'প্রক্রিয়াধীন',
  resolved: 'সমাধান হয়েছে',
};

export function AdminContentModule({
  banners,
  messages,
  subscribers,
  questions,
  onRefresh,
}: {
  banners: Banner[];
  messages: ContactMessageRow[];
  subscribers: { id: string; email: string; createdAt: string }[];
  questions: ProductQuestion[];
  onRefresh: () => Promise<void>;
}) {
  const { notify, refreshBootstrap } = useStore();
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#292929]">
          হোমপেজ ব্যানার ও প্রচারণা
        </h2>
        <div className="mt-4 space-y-3">
          {banners.map((b) => (
            <div key={b.id} className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="max-w-xl">
                <span className="font-semibold text-[#7A593E]">{BANNER_PLACEMENT_BN[b.placement] || b.placement}</span>
                <p className="font-semibold text-[#292929] text-sm mt-0.5">{b.title}</p>
                <p className="text-[#555555] mt-0.5">{b.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.put(`/admin/banners/${b.id}`, { isActive: !b.isActive });
                  await onRefresh();
                  await refreshBootstrap();
                  notify('ব্যানার প্রদর্শনের অবস্থা হালনাগাদ হয়েছে।');
                }}
                className={`px-3.5 py-1.5 rounded-lg border font-semibold ${
                  b.isActive ? 'border-[#254B38] text-[#254B38] bg-[#F7F2E8]' : 'border-[#D8D0C0] text-[#777777]'
                }`}
              >
                {b.isActive ? 'দৃশ্যমান' : 'লুকানো'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-display text-xl font-bold text-[#292929]">
          ক্রেতাদের প্রশ্নোত্তর ({toBnDigits(questions.filter((q) => !q.answer).length)}টি উত্তর বাকি)
        </h2>
        <div className="mt-3 space-y-3">
          {questions.length === 0 ? (
            <p className="text-xs text-[#666666]">এখনো কোনো প্রশ্ন আসেনি।</p>
          ) : (
            questions.map((q) => (
              <div key={q.id} className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-4 text-xs space-y-2">
                <p className="font-semibold text-[#292929]">প্রশ্ন: {q.question}</p>
                {q.answer ? (
                  <p className="text-[#254B38]">উত্তর: {q.answer}</p>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={answerDrafts[q.id] || ''}
                      onChange={(e) => setAnswerDrafts({ ...answerDrafts, [q.id]: e.target.value })}
                      placeholder="ক্রেতার প্রশ্নের উত্তর লিখুন..."
                      className="flex-1 rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const ans = answerDrafts[q.id];
                        if (!ans) return;
                        await api.post(`/admin/products/${q.productId}/answer/${q.id}`, { answer: ans });
                        await onRefresh();
                        notify('উত্তর প্রকাশ করা হয়েছে।');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#254B38] text-white font-semibold"
                    >
                      উত্তর দিন
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#292929]">
            যোগাযোগ ও পাইকারি অনুসন্ধান ({toBnDigits(messages.length)})
          </h2>
          {messages.length === 0 ? (
            <p className="text-xs text-[#666666]">এখনো কোনো বার্তা আসেনি।</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-4 text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[#292929]">{m.subject}</span>
                  <span className="font-semibold text-[#7A593E]">{INQUIRY_STATUS_BN[m.status] || m.status}</span>
                </div>
                <p className="text-[#555555]">{m.message}</p>
                <div className="flex items-center justify-between pt-1 text-[11px] text-[#666666]">
                  <span>{m.name} ({m.email} · {m.phone})</span>
                  {m.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.put(`/admin/messages/${m.id}`, { status: 'resolved' });
                        await onRefresh();
                        notify('সমাধান হয়েছে হিসেবে চিহ্নিত করা হয়েছে।');
                      }}
                      className="text-[#254B38] font-semibold hover:underline"
                    >
                      সমাধান হয়েছে চিহ্নিত করুন
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-4 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#292929]">
            নিউজলেটার গ্রাহক ({toBnDigits(subscribers.length)})
          </h2>
          <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-4 divide-y divide-[#EFE8D8] text-xs">
            {subscribers.length === 0 ? (
              <p className="text-[#666666]">এখনো কোনো সাবস্ক্রাইবার নেই।</p>
            ) : (
              subscribers.map((s) => (
                <div key={s.id} className="py-2 flex justify-between gap-2">
                  <span className="truncate text-[#292929]">{s.email}</span>
                  <span className="text-[#777777] shrink-0">{formatDate(s.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsModule({
  settings,
  onRefresh,
}: {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}) {
  const { user, updateUserSession, notify, refreshBootstrap } = useStore();
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);

  // Admin Account Settings state
  const [accountEmail, setAccountEmail] = useState(user?.email || '');
  const [accountPhone, setAccountPhone] = useState(user?.phone || '');
  const [passwordLastUpdated, setPasswordLastUpdated] = useState(user?.passwordLastUpdatedAt || user?.createdAt || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showMaskedPasswordInfo, setShowMaskedPasswordInfo] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    let active = true;
    api
      .get('/admin/account')
      .then(({ data }) => {
        if (!active || !data?.account) return;
        setAccountEmail(data.account.email || '');
        setAccountPhone(data.account.phone || '');
        setPasswordLastUpdated(data.account.passwordLastUpdatedAt || data.account.createdAt || '');
      })
      .catch(() => {
        if (!active || !user) return;
        setAccountEmail(user.email || '');
        setAccountPhone(user.phone || '');
        setPasswordLastUpdated(user.passwordLastUpdatedAt || user.createdAt || '');
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const isChangingEmail = accountEmail.trim().toLowerCase() !== (user?.email || '').toLowerCase();
    const isChangingPassword = newPassword.length > 0;

    if (isChangingPassword && newPassword.length < 8) {
      notify('New password must be at least 8 characters long.', 'error');
      return;
    }
    if (isChangingPassword && newPassword !== confirmPassword) {
      notify('New password and confirmation do not match.', 'error');
      return;
    }
    if ((isChangingEmail || isChangingPassword) && !currentPassword) {
      notify('Please enter your current password to save email or password changes.', 'error');
      return;
    }

    setSavingAccount(true);
    try {
      const { data } = await api.put('/admin/account', {
        email: accountEmail.trim(),
        phone: accountPhone.trim(),
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (data.token && data.user) {
        updateUserSession(data.token, data.user);
        setAccountEmail(data.user.email || '');
        setAccountPhone(data.user.phone || '');
        setPasswordLastUpdated(data.user.passwordLastUpdatedAt || data.user.createdAt || '');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify(data.message || 'Account settings updated successfully.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Unable to update account settings.'), 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const togglePaymentMethod = (key: keyof StoreSettings['paymentMethodsEnabled']) => {
    const current = form.paymentMethodsEnabled || {
      COD: true,
      bKash: false,
      Nagad: false,
      SSLCommerz: false,
    };
    const next = { ...current, [key]: !current[key] };
    if (!next.COD && !next.bKash && !next.Nagad && !next.SSLCommerz) {
      notify('অন্তত একটি পেমেন্ট পদ্ধতি চালু রাখা বাধ্যতামূলক।', 'error');
      return;
    }
    setForm({ ...form, paymentMethodsEnabled: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/settings', form);
      await onRefresh();
      await refreshBootstrap();
      notify('ওয়েবসাইটের সেটিংস সফলভাবে সংরক্ষণ করা হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      {/* Account Settings Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-[#254B38]" />
          <h2 className="font-display text-2xl font-bold text-[#292929]">Account Settings</h2>
        </div>

        {/* Current Admin Credentials Summary */}
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#F7F2E8]/70 p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-[#254B38] font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Current Admin Login Information</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#FFFEFA] border border-[#E5DEC9] p-3">
              <p className="text-[11px] text-[#666666]">Login Email</p>
              <p className="mt-1 font-semibold text-[#292929] break-all">{user?.email || accountEmail || '—'}</p>
            </div>
            <div className="rounded-xl bg-[#FFFEFA] border border-[#E5DEC9] p-3">
              <p className="text-[11px] text-[#666666]">Login Phone Number</p>
              <p className="mt-1 font-semibold text-[#292929] font-mono-num">{user?.phone || accountPhone || 'Not set'}</p>
            </div>
            <div className="rounded-xl bg-[#FFFEFA] border border-[#E5DEC9] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[#666666]">Current Password</p>
                <button
                  type="button"
                  onClick={() => setShowMaskedPasswordInfo((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#254B38] hover:underline"
                  aria-label={showMaskedPasswordInfo ? 'Hide password info' : 'Reveal password info'}
                >
                  {showMaskedPasswordInfo ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showMaskedPasswordInfo ? 'Hide' : 'Reveal'}
                </button>
              </div>
              {showMaskedPasswordInfo ? (
                <p className="mt-1 text-[11px] font-medium text-[#7A593E] leading-snug">
                  Encrypted securely (bcrypt hash) — plain-text password cannot be viewed. Use the form below to change it.
                </p>
              ) : (
                <p className="mt-1 font-mono-num text-sm font-bold tracking-widest text-[#292929]">
                  ••••••••••••
                </p>
              )}
              {passwordLastUpdated && (
                <p className="mt-1 text-[10px] text-[#777777]">
                  Last updated: {formatDate(passwordLastUpdated)}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Update Credentials Form */}
        <form onSubmit={handleSaveAccount} className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-6 space-y-4 text-xs">
          <div>
            <h3 className="font-display text-base font-bold text-[#292929]">Update Login Credentials</h3>
            <p className="text-[#666666] mt-0.5">
              Changes are securely hashed and saved to the server. Your current password is required to change your login email or password.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#292929] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={accountEmail}
                onChange={(e) => setAccountEmail(e.target.value)}
                placeholder="admin@matirswad.com.bd"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#292929] mb-1">Phone Number</label>
              <input
                type="tel"
                value={accountPhone}
                onChange={(e) => setAccountPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#292929] mb-1">
                Current Password <span className="font-normal text-[#666666]">(required for email or password changes)</span>
              </label>
              <div className="relative">
                <input
                  type={showCurrentPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="absolute inset-y-0 right-2.5 flex items-center text-[#666666] hover:text-[#254B38]"
                  aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                >
                  {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#292929] mb-1">New Password (optional)</label>
              <div className="relative">
                <input
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={newPassword ? 8 : undefined}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  className="absolute inset-y-0 right-2.5 flex items-center text-[#666666] hover:text-[#254B38]"
                  aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                >
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#292929] mb-1">Confirm New Password</label>
              <div className="relative">
                <input
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute inset-y-0 right-2.5 flex items-center text-[#666666] hover:text-[#254B38]"
                  aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={savingAccount}
              className="px-6 py-2.5 text-xs font-semibold rounded-xl bg-[#254B38] text-white hover:bg-[#1C3A2B] transition-colors disabled:opacity-60"
            >
              {savingAccount ? 'Updating...' : 'Save Account Settings'}
            </button>
          </div>
        </form>
      </section>

      {/* Existing Website & Delivery Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <h2 className="font-display text-2xl font-bold text-[#292929]">ওয়েবসাইট ও ডেলিভারি সেটিংস</h2>
      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block font-semibold text-[#292929] mb-1">দোকানের নাম</label>
          <input value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-[#292929] mb-1">সাপোর্ট ইমেইল</label>
          <input value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-[#292929] mb-1">সাপোর্ট ফোন নম্বর</label>
          <input value={form.supportPhone} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-[#292929] mb-1">হোয়াটসঅ্যাপ নম্বর</label>
          <input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-[#292929] mb-1">ফ্রি ডেলিভারির ন্যূনতম অর্ডার (৳)</label>
          <input type="number" value={form.freeShippingThreshold} onChange={(e) => setForm({ ...form, freeShippingThreshold: Number(e.target.value) })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-[#292929] mb-1">সর্বনিম্ন অর্ডার মূল্য (৳)</label>
          <input type="number" value={form.minimumOrderAmount} onChange={(e) => setForm({ ...form, minimumOrderAmount: Number(e.target.value) })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div className="sm:col-span-2">
          <label className="block font-semibold text-[#292929] mb-1">প্রস্তুতি ও প্যাকেজিং কেন্দ্রের ঠিকানা</label>
          <input value={form.kitchenAddress} onChange={(e) => setForm({ ...form, kitchenAddress: e.target.value })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div className="sm:col-span-2">
          <label className="block font-semibold text-[#292929] mb-1">আমাদের গল্প</label>
          <textarea rows={3} value={form.aboutStory} onChange={(e) => setForm({ ...form, aboutStory: e.target.value })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
        <div className="sm:col-span-2">
          <label className="block font-semibold text-[#292929] mb-1">পণ্য ফেরত ও রিফান্ড নীতি</label>
          <textarea rows={2} value={form.returnPolicy} onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
        </div>
      </div>

      {/* Payment Methods Management */}
      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-6 space-y-4 text-xs">
        <div>
          <h3 className="font-display text-base font-bold text-[#292929]">পেমেন্ট পদ্ধতি ব্যবস্থাপনা</h3>
          <p className="text-[#666666] mt-0.5">
            যে পদ্ধতিগুলো চালু (ON) থাকবে, শুধুমাত্র সেগুলোই ক্রেতার চেকআউট পেজে দেখাবে।
          </p>
        </div>

        <div className="divide-y divide-[#EFE8D8] border border-[#EFE8D8] rounded-xl overflow-hidden">
          {(
            [
              {
                key: 'COD',
                label: 'ক্যাশ অন ডেলিভারি (COD)',
                desc: 'পণ্য হাতে বুঝে পাওয়ার পর টাকা পরিশোধ',
              },
              {
                key: 'bKash',
                label: 'বিকাশ (bKash)',
                desc: 'ক্রেতা নিচের বিকাশ নম্বরে টাকা পাঠিয়ে TrxID দেবেন',
              },
              {
                key: 'Nagad',
                label: 'নগদ (Nagad)',
                desc: 'ক্রেতা নিচের নগদ নম্বরে টাকা পাঠিয়ে TrxID দেবেন',
              },
              {
                key: 'SSLCommerz',
                label: 'SSLCommerz / কার্ড',
                desc: 'সার্ভারে মার্চেন্ট গেটওয়ে কনফিগার থাকলে অনলাইন কার্ড পেমেন্ট',
              },
            ] as const
          ).map((item) => {
            const enabled = Boolean(form.paymentMethodsEnabled?.[item.key]);
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 p-3.5 bg-[#FFFEFA] hover:bg-[#F7F2E8]/40"
              >
                <div>
                  <p className="font-semibold text-[#292929] text-sm">{item.label}</p>
                  <p className="text-[#666666] mt-0.5">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`${item.label} ${enabled ? 'বন্ধ করুন' : 'চালু করুন'}`}
                  onClick={() => togglePaymentMethod(item.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    enabled
                      ? 'bg-[#254B38] border-[#254B38]'
                      : 'bg-[#E5DEC9] border-[#D8D0C0]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-red-700 mb-1">
              Advance Delivery Charge Payment Number (bKash / Nagad)
            </label>
            <input
              type="tel"
              value={form.deliveryPaymentNumber ?? form.bkashNumber ?? '01967620092'}
              onChange={(e) => setForm({ ...form, deliveryPaymentNumber: e.target.value })}
              placeholder="01967620092"
              className="w-full rounded-xl border border-red-300 bg-red-50/40 px-3 py-2 font-mono-num font-bold text-red-700"
            />
            <p className="text-[11px] text-[#666666] mt-1">
              Displayed prominently in red on the Checkout page beside bKash / Nagad for Cash on Delivery advance delivery charge payment.
            </p>
          </div>
          <div>
            <label className="block font-semibold text-[#292929] mb-1">বিকাশ নম্বর (bKash)</label>
            <input
              type="tel"
              value={form.bkashNumber ?? '01967620092'}
              onChange={(e) => setForm({ ...form, bkashNumber: e.target.value })}
              placeholder="01967620092"
              className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#292929] mb-1">নগদ নম্বর (Nagad)</label>
            <input
              type="tel"
              value={form.nagadNumber ?? '01967620092'}
              onChange={(e) => setForm({ ...form, nagadNumber: e.target.value })}
              placeholder="01967620092"
              className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num"
            />
          </div>
        </div>
      </div>

      {/* Delivery Zones */}
      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-6 space-y-3 text-xs">
        <div>
          <h3 className="font-display text-base font-bold text-[#292929]">ডেলিভারি জোন ও চার্জ</h3>
          <p className="text-[#666666] mt-0.5">
            চেকআউটে শুধুমাত্র নিচের ২টি ডেলিভারি অপশন (ঢাকার মধ্যে ও ঢাকার বাইরে) দেখানো হবে।
          </p>
        </div>
        <div className="space-y-2.5">
          {form.deliveryZones.map((zone, idx) => (
            <div key={zone.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-[#F7F2E8]/50 p-3 rounded-xl">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-[#555555] mb-1">এলাকার নাম</label>
                <input
                  value={zone.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      deliveryZones: form.deliveryZones.map((z, i) => (i === idx ? { ...z, name: e.target.value } : z)),
                    })
                  }
                  placeholder="এলাকার নাম"
                  className="w-full rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5 font-medium"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-[#555555] mb-1">ডেলিভারি সময়</label>
                <input
                  value={zone.estimatedDays}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      deliveryZones: form.deliveryZones.map((z, i) => (i === idx ? { ...z, estimatedDays: e.target.value } : z)),
                    })
                  }
                  placeholder="সময় (যেমন ১–২ দিন)"
                  className="w-full rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-[#555555] mb-1">চার্জ (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={zone.fee}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      deliveryZones: form.deliveryZones.map((z, i) => (i === idx ? { ...z, fee: Number(e.target.value) } : z)),
                    })
                  }
                  placeholder="চার্জ ৳"
                  className="w-full rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5 font-mono-num"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <button type="submit" disabled={saving} className="px-6 py-2.5 text-xs font-semibold rounded-xl bg-[#254B38] text-white hover:bg-[#1C3A2B] transition-colors">
        {saving ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}
      </button>
      </form>
    </div>
  );
}
