import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage, toBnDigits } from '../lib/api';

export function Footer() {
  const { settings, categories, notify } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/newsletter', { email: email.trim() });
      notify(data.message || 'ধন্যবাদ! আমাদের নতুন ব্যাচের খবরাখবর তালিকায় যুক্ত হয়েছেন।');
      setEmail('');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappHref = settings?.whatsappNumber
    ? `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`
    : 'https://wa.me/8801700000842';

  return (
    <footer className="bg-[#1C3326] text-[#DCE6D5] border-t border-[#254B38] no-print">
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4">
            <Link to="/" className="font-display text-2xl font-bold text-[#FFFEFA]">
              {settings?.storeName || 'মাটির স্বাদ'}
            </Link>
            <p className="mt-3 text-sm text-[#B7C7BA] leading-relaxed max-w-sm">
              নিজস্ব তত্ত্বাবধানে তৈরি ঘরোয়া আচার, সুন্দরবনের খাঁটি মধু, দানাদার গাওয়া ঘি, বাদাম, খেজুর ও দেশি মসলা—স্বাস্থ্যসম্মত প্যাকেজিংয়ে পৌঁছে যাচ্ছে আপনার ঘরে।
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] border border-[#3B6E52] hover:bg-[#2F5E46] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D9A441]" />
                হোয়াটসঅ্যাপে অর্ডার সহায়তা
              </a>
            </div>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold tracking-wide text-[#D9A441]">
              আমাদের পণ্য
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/shop?category=${cat.slug}`}
                    className="text-[#DCE6D5] hover:text-white transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold tracking-wide text-[#D9A441]">
              গ্রাহক সেবা
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/track-order" className="hover:text-white transition-colors">
                  অর্ডার ট্র্যাক করুন
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  যোগাযোগ ও কর্পোরেট অর্ডার
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  আমাদের রান্নাঘর ও মান নিয়ন্ত্রণ
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-white transition-colors">
                  আমার অ্যাকাউন্ট
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  অ্যাডমিন প্যানেল
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold tracking-wide text-[#D9A441]">
              নতুন ব্যাচের আপডেট
            </h3>
            <p className="mt-3 text-sm text-[#B7C7BA]">
              মৌসুমি আমের আচার, খেজুরের গুড় এবং সুন্দরবনের নতুন মধুর ব্যাচ তৈরি হলেই সবার আগে জানতে ইমেইল যুক্ত করুন।
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="আপনার ইমেইল লিখুন"
                className="flex-1 min-w-0 rounded-lg bg-[#254B38]/60 border border-[#3B6E52] px-3.5 py-2 text-sm text-[#FFFEFA] placeholder:text-[#9BB0A0] focus:outline-none focus:border-[#D9A441]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold bg-[#D9A441] text-[#1C3326] rounded-lg hover:bg-[#CD9732] transition-colors whitespace-nowrap shrink-0"
              >
                {submitting ? 'যুক্ত হচ্ছে...' : 'যুক্ত হোন'}
              </button>
            </form>
            <p className="mt-3 text-xs text-[#9BB0A0]">
              {settings?.kitchenAddress || 'বাড়ি ১৪, রোড ৬, বনানী, ঢাকা-১২১৩'} · {settings?.supportPhone || '+৮৮০ ১৭০০-০০০৮৪২'}
            </p>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#2B4E3B] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9BB0A0]">
          <p>© {toBnDigits(new Date().getFullYear())} {settings?.storeName || 'মাটির স্বাদ'}। সর্বস্বত্ব সংরক্ষিত।</p>
          <p>সারা বাংলাদেশে ক্যাশ অন ডেলিভারি · ফুড-গ্রেড জার প্যাকেজিং</p>
        </div>
      </div>
    </footer>
  );
}
