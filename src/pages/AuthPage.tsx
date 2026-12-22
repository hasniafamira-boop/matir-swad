import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage } from '../lib/api';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthPage() {
  const { loginWithSession, notify } = useStore();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewCodeHint, setPreviewCodeHint] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        const { data } = await api.post('/auth/login', { email, password });
        await loginWithSession(data.token, data.user);
        notify(`স্বাগতম, ${data.user.name}।`);
        navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
      } else if (mode === 'register') {
        const { data } = await api.post('/auth/register', {
          name,
          email,
          phone,
          password,
          referralCode,
        });
        await loginWithSession(data.token, data.user);
        notify('অ্যাকাউন্ট তৈরি সম্পন্ন হয়েছে! মাটির স্বাদ-এ স্বাগতম।');
        navigate('/dashboard');
      } else if (mode === 'forgot') {
        const { data } = await api.post('/auth/forgot-password', { email, phone });
        if (data.recoveryCodePreview) {
          setPreviewCodeHint(data.recoveryCodePreview);
        }
        notify(data.message);
        setMode('reset');
      } else if (mode === 'reset') {
        const { data } = await api.post('/auth/reset-password', {
          email,
          code: recoveryCode,
          newPassword,
        });
        notify(data.message);
        setPreviewCodeHint('');
        setMode('login');
      }
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="max-w-[480px] mx-auto px-4 sm:px-6 py-14">
      <div className="rounded-2xl border border-[#E6DFD1] bg-[#FFFEFA] p-7 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-4 mb-6">
          <h1 className="font-display text-2xl font-bold text-[#292929]">
            {mode === 'login'
              ? 'লগইন করুন'
              : mode === 'register'
              ? 'অ্যাকাউন্ট তৈরি করুন'
              : mode === 'forgot'
              ? 'অ্যাকাউন্ট পুনরুদ্ধার'
              : 'নতুন পাসওয়ার্ড সেট করুন'}
          </h1>
          <Link to="/admin" className="text-xs font-medium text-[#795548] hover:underline">
            অ্যাডমিন প্যানেল
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">পূর্ণ নাম</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="নুসরাত জাহান"
                className="w-full rounded-lg border border-[#D8D0C0] px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#3B3934] mb-1">ইমেইল ঠিকানা</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#D8D0C0] px-3.5 py-2.5 text-sm"
            />
          </div>

          {(mode === 'register' || mode === 'forgot') && (
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">
                মোবাইল নম্বর (বাংলাদেশ)
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-lg border border-[#D8D0C0] px-3.5 py-2.5 text-sm font-mono-num"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">পাসওয়ার্ড</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="কমপক্ষে ৬ অক্ষর"
                className="w-full rounded-lg border border-[#D8D0C0] px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">
                রেফারেল কোড (ঐচ্ছিক · +৫০ বোনাস পয়েন্ট)
              </label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="যেমন: NUSR4A1F"
                className="w-full rounded-lg border border-[#D8D0C0] px-3.5 py-2.5 text-sm font-mono-num uppercase"
              />
            </div>
          )}

          {mode === 'reset' && (
            <>
              {previewCodeHint && (
                <p className="text-xs bg-[#F7F2E8] border border-[#E6DFD1] rounded-lg p-3 text-[#254B38]">
                  যাচাই কোড: <span className="font-mono-num font-semibold">{previewCodeHint}</span>
                </p>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#3B3934] mb-1">৬ সংখ্যার রিকভারি কোড</label>
                <input
                  type="text"
                  required
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  className="w-full rounded-lg border border-[#D8D0C0] px-3.5 py-2.5 text-sm font-mono-num"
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
                  className="w-full rounded-lg border border-[#D8D0C0] px-3.5 py-2.5 text-sm"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 text-sm font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C] disabled:opacity-60 transition-colors"
          >
            {busy
              ? 'অনুগ্রহ করে অপেক্ষা করুন...'
              : mode === 'login'
              ? 'লগইন করুন'
              : mode === 'register'
              ? 'অ্যাকাউন্ট তৈরি করুন'
              : mode === 'forgot'
              ? 'যাচাই করুন ও কোড নিন'
              : 'পাসওয়ার্ড আপডেট করুন'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#EFEAE0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#57544D]">
          {mode === 'login' ? (
            <>
              <button type="button" onClick={() => setMode('register')} className="text-[#254B38] font-semibold hover:underline">
                নতুন ক্রেতা? অ্যাকাউন্ট তৈরি করুন
              </button>
              <button type="button" onClick={() => setMode('forgot')} className="hover:underline">
                পাসওয়ার্ড ভুলে গেছেন?
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="text-[#254B38] font-semibold hover:underline">
              লগইন পাতায় ফিরে যান
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
