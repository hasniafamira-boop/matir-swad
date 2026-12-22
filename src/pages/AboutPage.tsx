import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Sprout, Thermometer } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from '../components/ResilientImage';
import { MEDIA } from '../lib/mediaAssets';

const ABOUT_HERO_URL = MEDIA.honeyNutsJar;

export function AboutPage() {
  const { settings } = useStore();

  return (
    <main className="max-w-[1120px] mx-auto px-4 sm:px-6 py-12 space-y-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="text-xs font-semibold text-[#795548]">আমাদের গল্প</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#292929] leading-tight">
            ঘরোয়া যত্নে ধীরে তৈরি, সততার সাথে জারে সংরক্ষিত।
          </h1>
          <p className="text-sm text-[#4F4B43] leading-relaxed">
            {settings?.aboutStory ||
              'মাটির স্বাদ-এর যাত্রা শুরু হয়েছিল পরিবারের প্রতিটি মানুষের পাতে খাঁটি, ভেজালমুক্ত এবং ঐতিহ্যবাহী ঘরোয়া খাবার পৌঁছে দেওয়ার লক্ষ্য নিয়ে।'}
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/shop"
              className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C]"
            >
              আমাদের পণ্য দেখুন
            </Link>
            <Link
              to="/contact"
              className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-[#D8D0C0] hover:border-[#254B38]"
            >
              যোগাযোগ করুন
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 aspect-[4/3] rounded-2xl overflow-hidden border border-[#E6DFD1] bg-[#F7F2E8]">
          <ResilientImage
            src={ABOUT_HERO_URL}
            alt="মধু ও বাছাইকৃত ড্রাই ফ্রুটসের ঘরোয়া আয়োজন"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <section className="rounded-2xl border border-[#E6DFD1] bg-[#F7F2E8] p-8">
        <h2 className="font-display text-2xl font-bold text-[#292929]">
          আমাদের খাদ্য নিরাপত্তা ও মান নিয়ন্ত্রণ পদ্ধতি
        </h2>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-2">
            <Sprout className="w-5 h-5 text-[#254B38]" />
            <h3 className="text-sm font-bold text-[#292929]">কৃত্রিম প্রিজারভেটিভ মুক্ত</h3>
            <p className="text-xs text-[#57544D] leading-relaxed">
              আচার সংরক্ষণের জন্য আমরা কেবল কড়া রোদ, সামুদ্রিক লবণ ও ঘানি ভাঙা সরিষার তেল ব্যবহার করি।
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#254B38]" />
            <h3 className="text-sm font-bold text-[#292929]">জীবাণুমুক্ত কাচের জার</h3>
            <p className="text-xs text-[#57544D] leading-relaxed">
              প্রতিটি কাচের জার ও ঢাকনা গরম বাষ্পে জীবাণুমুক্ত করে তবেই খাদ্যপণ্য ভরা ও সিল করা হয়।
            </p>
          </div>
          <div className="space-y-2">
            <Thermometer className="w-5 h-5 text-[#254B38]" />
            <h3 className="text-sm font-bold text-[#292929]">ব্যাচ ও মেয়াদ নম্বর</h3>
            <p className="text-xs text-[#57544D] leading-relaxed">
              গাওয়া ঘি, বাদাম মাখন ও খেজুরের প্রতিটি ব্যাচে উৎপাদনের তারিখ ও মেয়াদ স্পষ্টভাবে লেখা থাকে।
            </p>
          </div>
          <div className="space-y-2">
            <CheckCircle2 className="w-5 h-5 text-[#254B38]" />
            <h3 className="text-sm font-bold text-[#292929]">সুরক্ষিত প্যাকেজিং ও ডেলিভারি</h3>
            <p className="text-xs text-[#57544D] leading-relaxed">
              কাচের জারগুলো বাবল-র‍্যাপ ও শক্ত কার্টনে মুড়িয়ে সারা দেশের ৬৪ জেলায় নিরাপদে পাঠানো হয়।
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-2">
        <h2 className="font-display text-xl font-bold text-[#292929]">রিটার্ন ও রিপ্লেসমেন্ট নীতিমালা</h2>
        <p className="text-sm text-[#57544D] leading-relaxed">
          {settings?.returnPolicy ||
            'পণ্য ডেলিভারির সময় কোনো জার ক্ষতিগ্রস্ত হলে অথবা মান নিয়ে কোনো আপত্তি থাকলে ডেলিভারির ৭ দিনের মধ্যে সিল না খোলা অবস্থায় বিনামূল্যে পরিবর্তন বা রিটার্ন করতে পারবেন।'}
        </p>
      </section>
    </main>
  );
}
