import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  MessageSquareHeart,
  PackageCheck,
  ShieldCheck,
  Sprout,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { api, extractErrorMessage, formatBDT, toBnDigits } from '../lib/api';
import { MEDIA } from '../lib/mediaAssets';

const HERO_COVER_URL = MEDIA.heroGreenCover;
const HONEYCOMB_PHOTO_URL = MEDIA.rawHoneycomb;
const HONEY_FLOWERS_NUTS_URL = MEDIA.honeyFlowersNuts;
const HONEY_NUTS_DARK_URL = MEDIA.honeyNutsJar;
const MIXED_ACHAR_URL = MEDIA.mixedAchar;
const OLIVE_ACHAR_URL = MEDIA.oliveAchar;
const GARLIC_NAGA_ACHAR_URL = MEDIA.garlicNagaAchar;

export function HomePage() {
  const {
    categories,
    banners,
    featuredProducts,
    bestSellers,
    newArrivals,
    trendingProducts,
    verifiedReviews,
    bootstrapLoading,
    notify,
  } = useStore();

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const heroBanner = banners.find((b) => b.placement === 'hero' && b.isActive);
  const seasonalBanner = banners.find((b) => b.placement === 'seasonal' && b.isActive);

  const allLoadedMap = new Map(
    [...featuredProducts, ...bestSellers, ...newArrivals, ...trendingProducts].map((p) => [p.id, p])
  );
  const allLoadedProducts = Array.from(allLoadedMap.values());

  const honeyAndNatural = allLoadedProducts
    .filter((p) => ['pure-honey', 'pure-ghee', 'healthy-food'].includes(p.categorySlug))
    .slice(0, 3);
  const pickleItems = allLoadedProducts
    .filter((p) => p.categorySlug === 'homemade-pickles')
    .slice(0, 2);
  const nutsAndDates = allLoadedProducts
    .filter((p) => ['premium-nuts', 'dry-fruits', 'dates', 'homemade-snacks'].includes(p.categorySlug))
    .slice(0, 3);

  const popularList = (bestSellers.length > 0 ? bestSellers : featuredProducts).slice(0, 3);
  const newestList = (newArrivals.length > 0 ? newArrivals : featuredProducts).slice(0, 3);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      const { data } = await api.post('/newsletter', { email: newsletterEmail.trim() });
      notify(data.message || 'ধন্যবাদ! আমাদের নতুন ব্যাচের খবরাখবর তালিকায় যুক্ত হয়েছেন।');
      setNewsletterEmail('');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <main className="bg-[#FFFEFA] text-[#292929]">
      {/* Hero Section — Full-bleed dark rustic honey cover with centered text */}
      <section className="relative min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-center justify-center overflow-hidden bg-[#181410] border-b border-[#E6DFD1]">
        <ResilientImage
          src={heroBanner?.image || HERO_COVER_URL}
          alt="সবুজ প্রকৃতির মাঝে কাচের জারে খাঁটি মধু, বাদাম ও ঘরোয়া আচার"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0E2418]/72 via-[#142D1E]/55 to-[#0E2418]/80"
        />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EBC16B]">
              মাটির স্বাদ · খাঁটি ঘরোয়া খাবার ও অর্গানিক প্যান্ট্রি
            </p>
            <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[58px] font-bold text-[#FFFEFA] leading-[1.16] drop-shadow-sm">
              {heroBanner?.title || 'ঘরের স্বাদ, ভালোবাসার ছোঁয়ায়'}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#F4EFE4] leading-relaxed max-w-2xl mx-auto">
              {heroBanner?.subtitle ||
                'বিশুদ্ধ উপকরণ আর যত্নে তৈরি ঘরোয়া খাবার পৌঁছে যাক আপনার পরিবারের প্রতিটি মানুষের কাছে। সুন্দরবনের খাঁটি মধু, রোদে শুকানো আমের আচার ও বাদাম—সবকিছুই ছোট ব্যাচে প্রস্তুত।'}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold rounded-lg bg-[#D9A441] text-[#1C2A21] hover:bg-[#E4B354] transition-colors whitespace-nowrap shadow-sm"
              >
                এখনই কেনাকাটা করুন
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/collections"
                className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold rounded-lg border border-[#FFFEFA]/70 bg-[#1B3729]/45 backdrop-blur-xs text-[#FFFEFA] hover:bg-[#FFFEFA]/15 transition-colors whitespace-nowrap"
              >
                বিশেষ সংগ্রহ দেখুন
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ১. জনপ্রিয় পণ্য */}
      <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#795548]">সবচেয়ে বেশি পছন্দের</p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
              জনপ্রিয় পণ্য
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#254B38] hover:underline underline-offset-4"
          >
            সব পণ্য দেখুন
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {bootstrapLoading ? (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-96 rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {popularList.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* ২. আমাদের বিশেষ সংগ্রহ */}
      <section className="bg-[#F7F2E8] border-y border-[#E6DFD1]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#795548]">খাঁটি ঘরোয়া আয়োজন</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
                আমাদের বিশেষ সংগ্রহ
              </h2>
            </div>
            <Link
              to="/collections"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#254B38] hover:underline underline-offset-4"
            >
              সব সংগ্রহ দেখুন
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Top 4 Signature Visual Collection Cards */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {categories.slice(0, 4).map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?category=${cat.slug}`}
                className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-[#E2D9C6] bg-[#1D3528] shadow-xs"
              >
                <ResilientImage
                  src={cat.image}
                  alt={cat.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#11241A]/90 via-[#11241A]/35 to-transparent"
                />
                <div className="relative z-10 h-full p-5 flex flex-col justify-end">
                  <h3 className="font-display text-xl font-bold text-[#FFFEFA] group-hover:text-[#EBC16B] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#E4ECE6] line-clamp-2 leading-relaxed">
                    {cat.description}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#EBC16B]">
                    সংগ্রহ দেখুন <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {/* Remaining 8 Pantry Collections with Thumbnails */}
          {categories.length > 4 && (
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {categories.slice(4).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${cat.slug}`}
                  className="group rounded-xl border border-[#E2D9C6] bg-[#FFFEFA] p-3 flex items-center gap-3 hover:border-[#254B38] hover:shadow-xs transition-all"
                >
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden bg-[#EFE8DA] shrink-0">
                    <ResilientImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#292929] group-hover:text-[#254B38] truncate">
                      {cat.name}
                    </h3>
                    <span className="text-[11px] font-medium text-[#6B665D] inline-flex items-center gap-1 mt-0.5">
                      দেখুন <ArrowRight className="w-3 h-3 text-[#254B38]" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ৩. মধু ও প্রাকৃতিক খাবার */}
      <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E6DFD1] bg-[#F7F2E8]">
              <ResilientImage
                src={HONEYCOMB_PHOTO_URL}
                alt="প্রাকৃতিক মৌচাক ও খাঁটি মধু"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#795548]">সাতক্ষীরা ও পাবনার খাঁটি সংগ্রহ</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
                মধু ও প্রাকৃতিক খাবার
              </h2>
              <p className="mt-2.5 text-sm text-[#57544D] leading-relaxed">
                কোনো রকম তাপ প্রয়োগ বা চিনি মেশানো ছাড়াই সরাসরি মৌচাক থেকে সংগৃহীত কাঁচা মধু এবং দেশি গরুর দুধের দই থেকে মন্থন করা গাওয়া ঘি।
              </p>
              <Link
                to="/shop?category=pure-honey"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#254B38] hover:underline underline-offset-4"
              >
                মধু ও ঘিয়ের সংগ্রহ দেখুন <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {(honeyAndNatural.length > 0 ? honeyAndNatural : popularList).slice(0, 2).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* ৪. ঘরে তৈরি আচার */}
      <section className="bg-[#F7F2E8] border-y border-[#E6DFD1]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 order-2 lg:order-1 space-y-4">
              {pickleItems.map((item) => (
                <Link
                  key={item.id}
                  to={`/product/${item.slug}`}
                  className="group flex items-center gap-4 rounded-xl border border-[#E2D9C6] bg-[#FFFEFA] p-4 hover:border-[#254B38] transition-colors"
                >
                  <div className="w-24 h-24 rounded-lg overflow-hidden bg-[#EFE8DA] shrink-0">
                    <ResilientImage
                      src={item.images[0]}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#795548]">{item.origin}</p>
                    <h3 className="font-display text-lg font-bold text-[#292929] group-hover:text-[#254B38] truncate">
                      {item.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#57544D] line-clamp-1">{item.shortDescription}</p>
                    <p className="mt-1.5 font-mono-num text-sm font-bold text-[#254B38]">
                      {formatBDT(item.variants[0]?.price || 0)} ({item.variants[0]?.weightLabel})
                    </p>
                  </div>
                </Link>
              ))}
              <Link
                to="/shop?category=homemade-pickles"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#254B38] hover:underline underline-offset-4 pt-2"
              >
                সব ঘরোয়া আচার দেখুন <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E2D9C6]">
                  <ResilientImage
                    src={OLIVE_ACHAR_URL}
                    alt="ঘরে তৈরি জলপাই ও মসলা আচার"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E2D9C6]">
                  <ResilientImage
                    src={GARLIC_NAGA_ACHAR_URL}
                    alt="সরিষার তেলে ঝাল ঘরোয়া আচার"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="mt-6">
                <p className="text-xs font-semibold text-[#795548]">মা-খালাদের ঐতিহ্যবাহী রেসিপি</p>
                <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
                  ঘরে তৈরি আচার
                </h2>
                <p className="mt-2.5 text-sm text-[#4F4B43] leading-relaxed">
                  চাঁপাইনবাবগঞ্জের ফজলি আম ও দেশি রসুনের কোয়া হাতে বাছা ভাজা মসলার সাথে মিলিয়ে কয়েকদিন কড়া রোদে জারিত করা হয় খাঁটি ঘানি ভাঙা সরিষার তেলে।
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ৫. বাদাম ও ড্রাই ফ্রুটস */}
      <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#795548]">প্রতিদিনের পুষ্টিকর স্ন্যাকস</p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
              বাদাম ও ড্রাই ফ্রুটস
            </h2>
          </div>
          <Link
            to="/shop?category=premium-nuts"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#254B38] hover:underline underline-offset-4"
          >
            সব বাদাম ও খেজুর দেখুন <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-4 rounded-xl overflow-hidden border border-[#E6DFD1] bg-[#F7F2E8] flex flex-col">
            <div className="aspect-[4/3] overflow-hidden">
              <ResilientImage
                src={HONEY_FLOWERS_NUTS_URL}
                alt="বাছাইকৃত কাজু, কাঠবাদাম, আখরোট ও পেস্তা"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#292929]">
                  মচমচে বাছাইকৃত বাদাম ও মেডজুল খেজুর
                </h3>
                <p className="mt-2 text-xs text-[#57544D] leading-relaxed">
                  প্রতিটি ব্যাচ বাছাই করে এয়ারটাইট ফুড-গ্রেড জারে প্যাক করা হয়, যাতে দীর্ঘদিন তাজা ও মচমচে থাকে।
                </p>
              </div>
              <Link
                to="/shop?category=dates"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#254B38]"
              >
                খেজুর সংগ্রহ দেখুন <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {nutsAndDates.slice(0, 2).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* ৬. কেন আমাদের বেছে নেবেন? */}
      <section className="bg-[#F7F2E8] border-y border-[#E6DFD1]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-14">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-[#795548]">আমাদের অঙ্গীকার</p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
              কেন আমাদের বেছে নেবেন?
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-xl border border-[#E2D9C6] bg-[#FFFEFA] p-5">
              <Sprout className="w-6 h-6 text-[#254B38]" strokeWidth={1.7} />
              <h3 className="mt-3 font-display text-lg font-bold text-[#292929]">
                উৎস থেকে সরাসরি সংগ্রহ
              </h3>
              <p className="mt-1.5 text-xs text-[#57544D] leading-relaxed">
                সাতক্ষীরার মৌয়াল ও পাবনার খামারিদের কাছ থেকে কোনো মধ্যস্বত্বভোগী ছাড়াই খাঁটি কাঁচামাল সংগ্রহ।
              </p>
            </div>
            <div className="rounded-xl border border-[#E2D9C6] bg-[#FFFEFA] p-5">
              <ShieldCheck className="w-6 h-6 text-[#254B38]" strokeWidth={1.7} />
              <h3 className="mt-3 font-display text-lg font-bold text-[#292929]">
                পরিচ্ছন্ন ঘরোয়া রান্নাঘর
              </h3>
              <p className="mt-1.5 text-xs text-[#57544D] leading-relaxed">
                কৃত্রিম প্রিজারভেটিভ বা রং ছাড়াই জীবাণুমুক্ত পরিবেশে তৈরি ও কাচের জারে সিলড প্যাকেজিং।
              </p>
            </div>
            <div className="rounded-xl border border-[#E2D9C6] bg-[#FFFEFA] p-5">
              <PackageCheck className="w-6 h-6 text-[#254B38]" strokeWidth={1.7} />
              <h3 className="mt-3 font-display text-lg font-bold text-[#292929]">
                ব্যাচ ও উৎপাদনের তারিখ
              </h3>
              <p className="mt-1.5 text-xs text-[#57544D] leading-relaxed">
                প্রতিটি জারের গায়ে স্পষ্ট উৎপাদনের তারিখ, ব্যাচ নম্বর এবং সংরক্ষণের নির্দেশিকা দেওয়া থাকে।
              </p>
            </div>
            <div className="rounded-xl border border-[#E2D9C6] bg-[#FFFEFA] p-5">
              <CheckCircle2 className="w-6 h-6 text-[#254B38]" strokeWidth={1.7} />
              <h3 className="mt-3 font-display text-lg font-bold text-[#292929]">
                সারা দেশে ক্যাশ অন ডেলিভারি
              </h3>
              <p className="mt-1.5 text-xs text-[#57544D] leading-relaxed">
                দেশের ৬৪টি জেলায় বাবল-র‍্যাপ ও সুরক্ষিত বক্সে পার্সেল ডেলিভারি—হাতে পেয়ে যাচাই করে মূল্য পরিশোধ।
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ৭. আমাদের গল্প */}
      <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E6DFD1] bg-[#F7F2E8]">
              <ResilientImage
                src={MIXED_ACHAR_URL}
                alt="কাচের জারে ঘরে তৈরি আচার ও দেশি মসলা"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#795548]">মাটির স্বাদ-এর যাত্রা</p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
              আমাদের গল্প
            </h2>
            <p className="mt-4 text-sm sm:text-[15px] text-[#4F4B43] leading-relaxed">
              শহরের ব্যস্ত জীবনে আমরা অনেকেই গ্রামের সেই খাঁটি রোদে শুকানো আচার, মাটির হাঁড়ির গাওয়া ঘি বা মৌচাক থেকে সংগ্রহ করা মধুর স্বাদ মিস করি। মাটির স্বাদ শুরু হয়েছিল একটি ছোট পারিবারিক উদ্যোগ হিসেবে—যেখানে কোনো বড় কারখানা বা রাসায়নিক ছাড়াই কেবল পরিষ্কার উপকরণ ও ধৈর্য নিয়ে খাবার তৈরি হয়।
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/about"
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] transition-colors"
              >
                পুরো গল্প পড়ুন
              </Link>
              <Link
                to="/contact?type=bulk_order"
                className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-[#D8D0C0] bg-[#FFFEFA] text-[#292929] hover:border-[#254B38] transition-colors"
              >
                উপহার ও কর্পোরেট অর্ডার
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ৮. ক্রেতাদের অভিজ্ঞতা (Real database reviews only) */}
      <section className="bg-[#F7F2E8] border-y border-[#E6DFD1]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#795548]">সত্যিকারের ক্রেতা মতামত</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
                ক্রেতাদের অভিজ্ঞতা
              </h2>
            </div>
          </div>

          {verifiedReviews.length > 0 ? (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {verifiedReviews.slice(0, 6).map((review) => (
                <article
                  key={review.id}
                  className="rounded-xl border border-[#E2D9C6] bg-[#FFFEFA] p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[#D9A441]">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-[#D9A441]" />
                      ))}
                    </div>
                    <h3 className="mt-2.5 text-sm font-bold text-[#292929]">{review.title}</h3>
                    <p className="mt-1.5 text-xs text-[#57544D] leading-relaxed">
                      “{review.comment}”
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#EFEAE0] flex items-center justify-between text-xs text-[#6B665D]">
                    <span className="font-semibold text-[#292929]">{review.userName}</span>
                    <span>{review.verifiedPurchase ? 'নিশ্চিতকৃত ক্রেতা' : 'ক্রেতা'}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-8 rounded-2xl border border-[#E2D9C6] bg-[#FFFEFA] p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <span className="w-11 h-11 rounded-xl bg-[#EBF1EB] text-[#254B38] flex items-center justify-center shrink-0">
                  <MessageSquareHeart className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-xl font-bold text-[#292929]">
                    আপনার প্রকৃত অভিজ্ঞতাই আমাদের কাছে সবচেয়ে মূল্যবান
                  </h3>
                  <p className="mt-1 text-sm text-[#57544D] max-w-2xl">
                    আমরা কোনো বানানো বা ভুয়া রিভিউ প্রকাশ করি না। আমাদের পণ্য ব্যবহার করে প্রতিটি পণ্যের পাতায় আপনার নিজের মতামত ও রেটিং দিতে পারেন।
                  </p>
                </div>
              </div>
              <Link
                to="/shop"
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] whitespace-nowrap shrink-0"
              >
                পণ্য দেখুন ও রিভিউ দিন
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ৯. নতুন পণ্য ও গিফট হ্যাম্পার */}
      <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#795548]">সদ্য প্রস্তুতকৃত</p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#292929]">
              নতুন পণ্য
            </h2>
          </div>
          <Link
            to="/shop?sort=newest"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#254B38] hover:underline underline-offset-4"
          >
            সব নতুন পণ্য দেখুন <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {newestList.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {seasonalBanner && (
          <div className="mt-14 rounded-2xl bg-[#254B38] text-[#FFFEFA] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#D9A441]">
                উৎসব ও পারিবারিক উপহারের আয়োজন
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold leading-snug">
                {seasonalBanner.title}
              </h2>
              <p className="mt-3 text-sm text-[#DCE6D5] leading-relaxed max-w-lg">
                {seasonalBanner.subtitle}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to={seasonalBanner.ctaLink || '/shop?category=gift-hampers'}
                  className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#D9A441] text-[#1C3326] hover:bg-[#CD9732] transition-colors"
                >
                  {seasonalBanner.ctaLabel || 'গিফট হ্যাম্পার দেখুন'}
                </Link>
                <Link
                  to="/contact?type=bulk_order"
                  className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-[#4E7A61] text-[#FFFEFA] hover:bg-[#2F5E46] transition-colors"
                >
                  কাস্টম হ্যাম্পার কোটেশন নিন
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5 min-h-[240px]">
              <ResilientImage
                src={seasonalBanner.image || HONEY_NUTS_DARK_URL}
                alt="মাটির স্বাদ গিফট হ্যাম্পার"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}
      </section>

      {/* ১০. নিউজলেটার */}
      <section className="bg-[#F7F2E8] border-t border-[#E6DFD1]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-12">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold text-[#292929]">
                নিউজলেটার — নতুন মৌসুমি ব্যাচের খবর সবার আগে পান
              </h2>
              <p className="mt-1 text-sm text-[#57544D]">
                আমাদের সুন্দরবনের মধু, শীতের খেজুর গুড় বা আমের আচারের নতুন ব্যাচ তৈরি হলেই ইমেইলে জানিয়ে দেওয়া হবে।
              </p>
            </div>
            <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto lg:min-w-[400px]">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="আপনার ইমেইল ঠিকানা"
                className="flex-1 rounded-lg border border-[#D8D0C0] bg-[#FFFEFA] px-4 py-2.5 text-sm text-[#292929] focus:outline-none focus:border-[#254B38]"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] transition-colors whitespace-nowrap"
              >
                {subscribing ? 'যুক্ত হচ্ছে...' : 'সাবস্ক্রাইব করুন'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
