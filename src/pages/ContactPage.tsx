import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage } from '../lib/api';

const FAQS = [
  {
    q: 'সুন্দরবনের মধু ও পাবনার ঘি-এর বিশুদ্ধতা কীভাবে নিশ্চিত করা হয়?',
    a: 'আমরা সাতক্ষীরার অভিজ্ঞ মৌয়ালদের কাছ থেকে সরাসরি চাক ভাঙা কাঁচা মধু এবং পাবনা-সিরাজগঞ্জের খামারিদের কাছ থেকে দেশি গরুর দুধের দই থেকে তৈরি গাওয়া ঘি সংগ্রহ করি। প্রতিটি ব্যাচ যাচাই করে তাপ প্রয়োগ ছাড়াই জারে ভরা হয়।',
  },
  {
    q: 'সারা বাংলাদেশে ক্যাশ অন ডেলিভারি কীভাবে কাজ করে?',
    a: 'অগ্রিম কোনো টাকা ছাড়াই অর্ডার করতে পারেন। ঢাকার ভেতরে ১-২ দিনে এবং ঢাকার বাইরে ২-৪ দিনের মধ্যে কুরিয়ারের মাধ্যমে পণ্য পৌঁছে যাবে। পণ্য হাতে পেয়ে যাচাই করে টাকা পরিশোধ করবেন।',
  },
  {
    q: 'বিয়ে, ঈদ বা কর্পোরেট অনুষ্ঠানের জন্য কি কাস্টম গিফট বক্স নেওয়া যায়?',
    a: 'জি অবশ্যই। এই পাতার ফর্মে "কর্পোরেট গিফট হ্যাম্পার" অথবা "পাইকারি / বাল্ক অর্ডার" নির্বাচন করে আপনার চাহিদা ও পরিমাণ জানালে আমাদের টিম ২৪ ঘণ্টার মধ্যে কোটেশন পাঠিয়ে দেবে।',
  },
  {
    q: 'কুরিয়ারে আসার সময় কোনো কাচের জার ভেঙে গেলে করণীয় কী?',
    a: 'ডেলিভারি পাওয়ার ৪৮ ঘণ্টার মধ্যে ছবি তুলে আমাদের হোয়াটসঅ্যাপে অথবা অর্ডার সাপোর্ট ফর্মে পাঠালে আমরা সম্পূর্ণ বিনামূল্যে নতুন জার পাঠিয়ে দেব।',
  },
];

export function ContactPage() {
  const [searchParams] = useSearchParams();
  const { settings, notify } = useStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [inquiryType, setInquiryType] = useState<
    'general' | 'bulk_order' | 'order_support' | 'corporate_gift'
  >((searchParams.get('type') as 'bulk_order') || 'general');
  const [orderNumber, setOrderNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/contact', {
        name,
        email,
        phone,
        inquiryType,
        orderNumber,
        subject,
        message,
      });
      notify(data.message || 'আপনার বার্তাটি সফলভাবে পৌঁছেছে।');
      setName('');
      setEmail('');
      setPhone('');
      setOrderNumber('');
      setSubject('');
      setMessage('');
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
    <main className="max-w-[1150px] mx-auto px-4 sm:px-6 py-12 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#795548]">সহায়তা ও কর্পোরেট ডেস্ক</p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#292929]">
              যোগাযোগ ও বাল্ক অর্ডার
            </h1>
            <p className="mt-3 text-sm text-[#57544D] leading-relaxed">
              যেকোনো অর্ডার সংক্রান্ত প্রশ্ন, উৎসবের উপহার বক্স কিংবা পাইকারি অর্ডারের জন্য সরাসরি আমাদের সাথে যোগাযোগ করুন।
            </p>
          </div>

          <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] p-5 space-y-4 text-xs text-[#3B3934]">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#254B38] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#292929]">মাটির স্বাদ রান্নাঘর ও অফিস</p>
                <p>{settings?.kitchenAddress || 'বাড়ি ১৪, রোড ৬, বনানী, ঢাকা-১২১৩'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#254B38] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#292929]">ফোন ও অর্ডার হেল্পলাইন</p>
                <p className="font-mono-num">{settings?.supportPhone || '+৮৮০ ১৭০০-০০০৮৪২'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#254B38] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#292929]">ইমেইল</p>
                <p>{settings?.supportEmail || 'support@matirswad.com.bd'}</p>
              </div>
            </div>
          </div>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 px-5 py-3 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C] transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#D9A441]" />
            সরাসরি হোয়াটসঅ্যাপে কথা বলুন
          </a>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[#292929]">
            আমাদের বার্তা পাঠান
          </h2>
          <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">আপনার নাম *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">ইমেইল *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">মোবাইল নম্বর</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">বিষয়ের ধরন</label>
              <select
                value={inquiryType}
                onChange={(e) =>
                  setInquiryType(
                    e.target.value as 'general' | 'bulk_order' | 'order_support' | 'corporate_gift'
                  )
                }
                className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm bg-white"
              >
                <option value="general">সাধারণ জিজ্ঞাসা</option>
                <option value="bulk_order">পাইকারি / বাল্ক অর্ডার</option>
                <option value="corporate_gift">কর্পোরেট গিফট হ্যাম্পার</option>
                <option value="order_support">অর্ডার সংক্রান্ত সহায়তা</option>
              </select>
            </div>
            {inquiryType === 'order_support' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#3B3934] mb-1">অর্ডার নম্বর</label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                  placeholder="MS-XXXXXX"
                  className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm font-mono-num"
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">বিষয় *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="যেমন: ৫০টি কর্পোরেট গিফট বক্সের কোটেশন"
                className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3B3934] mb-1">বিস্তারিত বার্তা *</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C] disabled:opacity-60"
              >
                {submitting ? 'পাঠানো হচ্ছে...' : 'বার্তা পাঠান'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* FAQ Section */}
      <section className="pt-8 border-t border-[#E6DFD1]">
        <h2 className="font-display text-2xl font-bold text-[#292929]">সচরাচর জিজ্ঞাসিত প্রশ্ন</h2>
        <div className="mt-5 space-y-3">
          {FAQS.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-bold text-[#292929]"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#57544D] transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <div className="px-5 pb-4 text-xs text-[#4F4B43] leading-relaxed border-t border-[#EFEAE0] pt-3">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
