import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage, formatBDT, formatDate, toBnDigits } from '../lib/api';
import { getFallbackProductDetail } from '../lib/catalogFallback';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import type { Product, ProductBatch, ProductQuestion, Review } from '../types';

export function ProductDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, addToCart, wishlistIds, toggleWishlist, recordRecentlyViewed, notify } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [questions, setQuestions] = useState<ProductQuestion[]>([]);
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [fbt, setFbt] = useState<Product[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [infoTab, setInfoTab] = useState<'ingredients' | 'storage' | 'nutrition'>('ingredients');

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [questionText, setQuestionText] = useState('');
  const [submittingQuestion, setSubmittingQuestion] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    const applyDetail = (data: {
      product: Product;
      reviews?: Review[];
      questions?: ProductQuestion[];
      batches?: ProductBatch[];
      frequentlyBoughtTogether?: Product[];
      relatedProducts?: Product[];
    }) => {
      const loaded = data.product;
      setProduct(loaded);
      setReviews(data.reviews || []);
      setQuestions(data.questions || []);
      setBatches(data.batches || []);
      setFbt(data.frequentlyBoughtTogether || []);
      setRelated(data.relatedProducts || []);
      setSelectedVariantId(loaded.variants[0]?.id || '');
      setActiveImageIdx(0);
      setQuantity(1);
      recordRecentlyViewed(loaded.id);
    };

    api
      .get(`/products/${slug}`)
      .then(({ data }) => {
        if (
          data &&
          typeof data === 'object' &&
          data.product &&
          Array.isArray(data.product.variants)
        ) {
          applyDetail(data);
        } else {
          const fallback = getFallbackProductDetail(slug);
          if (fallback) applyDetail(fallback);
        }
      })
      .catch((err) => {
        const fallback = getFallbackProductDetail(slug);
        if (fallback) {
          applyDetail(fallback);
        } else {
          notify(extractErrorMessage(err, 'পণ্যটি খুঁজে পাওয়া যায়নি।'), 'error');
        }
      })
      .finally(() => setLoading(false));
  }, [notify, recordRecentlyViewed, slug]);

  if (loading) {
    return (
      <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 aspect-[4/3] rounded-2xl bg-[#F7F2E8] animate-pulse" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-8 w-3/4 bg-[#F7F2E8] rounded animate-pulse" />
            <div className="h-24 bg-[#F7F2E8] rounded animate-pulse" />
            <div className="h-40 bg-[#F7F2E8] rounded animate-pulse" />
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-[#292929]">পণ্যটি খুঁজে পাওয়া যায়নি</h1>
        <Link
          to="/shop"
          className="inline-block mt-5 px-5 py-2.5 text-xs font-semibold bg-[#254B38] text-white rounded-lg"
        >
          সব পণ্য দেখুন
        </Link>
      </main>
    );
  }

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const activeBatch =
    batches.find((b) => b.variantId === variant?.id) || batches[0];
  const isWishlisted = wishlistIds.includes(product.id);
  const discountPct =
    variant && variant.originalPrice > variant.price
      ? Math.round(((variant.originalPrice - variant.price) / variant.originalPrice) * 100)
      : 0;

  const handleImageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin(`${x}% ${y}%`);
  };

  const handleBuyNow = () => {
    if (!variant || variant.stock < 1) return;
    addToCart(product, variant, quantity, false);
    navigate('/checkout');
  };

  const handleAddBundle = () => {
    if (variant && variant.stock > 0) {
      addToCart(product, variant, 1, false);
    }
    for (const item of fbt) {
      const v = item.variants.find((vr) => vr.stock > 0);
      if (v) addToCart(item, v, 1, false);
    }
    notify('প্রয়োজনীয় সবগুলো পণ্য একসাথে কার্টে যোগ হয়েছে।');
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('রিভিউ লিখতে অনুগ্রহ করে আগে লগইন করুন।', 'info');
      navigate('/auth');
      return;
    }
    setSubmittingReview(true);
    try {
      const { data } = await api.post(`/products/${product.id}/reviews`, {
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviews((prev) => [data.review, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      notify('ধন্যবাদ! আপনার রিভিউটি সফলভাবে প্রকাশিত হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('প্রশ্ন করতে অনুগ্রহ করে আগে লগইন করুন।', 'info');
      navigate('/auth');
      return;
    }
    setSubmittingQuestion(true);
    try {
      const { data } = await api.post(`/products/${product.id}/questions`, {
        question: questionText,
      });
      setQuestions((prev) => [data.question, ...prev]);
      setQuestionText('');
      notify('আপনার প্রশ্নটি জমা হয়েছে! আমাদের টিম দ্রুত উত্তর দেবে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setSubmittingQuestion(false);
    }
  };

  return (
    <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-10">
      {/* Breadcrumb */}
      <nav className="text-xs text-[#6B665D] flex items-center gap-2 mb-6">
        <Link to="/" className="hover:text-[#254B38]">হোম</Link>
        <span>/</span>
        <Link to={`/shop?category=${product.categorySlug}`} className="hover:text-[#254B38]">
          {product.categoryName}
        </Link>
        <span>/</span>
        <span className="text-[#292929] font-medium truncate">{product.name}</span>
      </nav>

      {/* Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Sticky Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div
            onClick={() => setZoomed((z) => !z)}
            onMouseMove={handleImageMouseMove}
            onMouseLeave={() => setZoomed(false)}
            className="relative aspect-[4/3] rounded-2xl border border-[#E6DFD1] bg-[#F7F2E8] overflow-hidden cursor-zoom-in"
          >
            <ResilientImage
              src={product.images[activeImageIdx] || product.images[0]}
              alt={product.name}
              fallbackLabel={product.name}
              className="w-full h-full object-cover transition-transform duration-200"
            />
            {zoomed && (
              <div
                className="absolute inset-0 bg-no-repeat bg-cover pointer-events-none hidden sm:block"
                style={{
                  backgroundImage: `url(${product.images[activeImageIdx] || product.images[0]})`,
                  backgroundPosition: zoomOrigin,
                  transform: 'scale(1.85)',
                  transformOrigin: zoomOrigin,
                }}
              />
            )}
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FFFEFA]/90 border border-[#E6DFD1] text-[11px] font-medium text-[#292929]">
              <ZoomIn className="w-3.5 h-3.5" />
              {zoomed ? 'স্বাভাবিক মাপে দেখুন' : 'বড় করে দেখতে ক্লিক করুন'}
            </span>
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-20 aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors shrink-0 ${
                    activeImageIdx === idx ? 'border-[#254B38]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <ResilientImage src={img} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Details & Purchase */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B665D]">
              <span className="font-semibold text-[#795548]">{product.categoryName}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {product.origin}
              </span>
            </div>

            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#292929] leading-tight">
              {product.name}
            </h1>

            {(reviews.length > 0 || product.soldCount > 0) && (
              <div className="mt-3 flex items-center gap-4 text-xs">
                {reviews.length > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#292929] tabular-nums">
                    <Star className="w-4 h-4 fill-[#D9A441] text-[#D9A441]" />
                    {toBnDigits(product.ratingAverage.toFixed(1))} ({toBnDigits(reviews.length)}টি রিভিউ)
                  </span>
                )}
                {product.soldCount > 0 && (
                  <span className="text-[#6B665D] tabular-nums">
                    {toBnDigits(product.soldCount)}টি বিক্রি হয়েছে
                  </span>
                )}
              </div>
            )}

            <p className="mt-4 text-sm text-[#4F4B43] leading-relaxed">{product.description}</p>
          </div>

          {variant && (
            <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] p-5 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="font-mono-num text-3xl font-bold text-[#254B38]">
                  {formatBDT(variant.price)}
                </span>
                {variant.originalPrice > variant.price && (
                  <span className="font-mono-num text-base text-[#8E887D] line-through">
                    {formatBDT(variant.originalPrice)}
                  </span>
                )}
                {discountPct > 0 && (
                  <span className="text-xs font-semibold text-[#9A5B13]">
                    {toBnDigits(discountPct)}% সাশ্রয়
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-[#292929]">
                    ওজন নির্বাচন করুন: {variant.weightLabel}
                  </span>
                  <span className="font-mono-num text-[#6B665D]">কোড: {variant.sku}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQuantity(1);
                      }}
                      className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        v.id === variant.id
                          ? 'bg-[#254B38] text-[#FFFEFA] border-[#254B38]'
                          : 'bg-[#FFFEFA] text-[#292929] border-[#D8D0C0] hover:border-[#254B38]'
                      }`}
                    >
                      {v.weightLabel} · {formatBDT(v.price)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                <span className={variant.stock > 0 ? 'font-medium text-[#254B38]' : 'font-semibold text-red-700'}>
                  {variant.stock > 0
                    ? `স্টকে আছে (${toBnDigits(variant.stock)}টি জার ডেলিভারির জন্য প্রস্তুত)`
                    : 'এই মুহূর্তে স্টক শেষ'}
                </span>
                {activeBatch && (
                  <span className="inline-flex items-center gap-1 text-[#57544D] font-mono-num">
                    <Calendar className="w-3.5 h-3.5" />
                    ব্যাচ {activeBatch.batchNumber} · মেয়াদ {formatDate(activeBatch.expiryDate)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <div className="inline-flex items-center rounded-lg border border-[#D8D0C0] bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="পরিমাণ কমান"
                    className="p-2.5 hover:bg-[#F7F2E8]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="font-mono-num px-4 text-sm font-semibold">
                    {toBnDigits(quantity)}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= variant.stock}
                    onClick={() => setQuantity((q) => Math.min(variant.stock, q + 1))}
                    aria-label="পরিমাণ বাড়ান"
                    className="p-2.5 hover:bg-[#F7F2E8] disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={variant.stock < 1}
                  onClick={() => addToCart(product, variant, quantity)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] disabled:opacity-50 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  কার্টে যোগ করুন
                </button>

                <button
                  type="button"
                  disabled={variant.stock < 1}
                  onClick={handleBuyNow}
                  className="px-5 py-3 text-sm font-semibold rounded-lg bg-[#D9A441] text-[#1C3326] hover:bg-[#CD9732] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  এখনই কিনুন
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label="পছন্দের তালিকায় রাখুন"
                  className={`p-3 rounded-lg border transition-colors ${
                    isWishlisted
                      ? 'bg-[#DCE6D5] border-[#254B38] text-[#254B38]'
                      : 'bg-white border-[#D8D0C0] text-[#3B3934] hover:border-[#254B38]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#254B38]' : ''}`} />
                </button>
              </div>
            </div>
          )}

          {/* Food Transparency Tabs */}
          <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA]">
            <div className="flex border-b border-[#E6DFD1]">
              {(
                [
                  { id: 'ingredients', label: 'উপাদান ও অ্যালার্জি তথ্য' },
                  { id: 'storage', label: 'সংরক্ষণের নিয়ম ও মেয়াদ' },
                  { id: 'nutrition', label: 'পুষ্টিগুণ' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInfoTab(tab.id)}
                  className={`flex-1 py-3 px-3 text-xs font-semibold border-b-2 transition-colors ${
                    infoTab === tab.id
                      ? 'border-[#254B38] text-[#254B38]'
                      : 'border-transparent text-[#6B665D] hover:text-[#292929]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5 text-xs text-[#3B3934] space-y-3 leading-relaxed">
              {infoTab === 'ingredients' && (
                <>
                  <div>
                    <span className="font-semibold text-[#292929]">উপাদানসমূহ: </span>
                    {product.ingredients.join(', ')}
                  </div>
                  <div className="flex items-start gap-2 pt-2 border-t border-[#EFEAE0]">
                    <AlertTriangle className="w-4 h-4 text-[#9A5B13] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#292929]">অ্যালার্জি সংক্রান্ত তথ্য: </span>
                      {product.allergens.join(', ')}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#254B38] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#292929]">প্রস্তুত প্রণালি: </span>
                      {product.preparationMethod}
                    </div>
                  </div>
                </>
              )}

              {infoTab === 'storage' && (
                <>
                  <p>
                    <span className="font-semibold text-[#292929]">সংরক্ষণের নিয়ম: </span>
                    {product.storageInstructions}
                  </p>
                  <p>
                    <span className="font-semibold text-[#292929]">মেয়াদ: </span>
                    {product.shelfLife}
                  </p>
                  {batches.length > 0 && (
                    <div className="pt-2 border-t border-[#EFEAE0]">
                      <p className="font-semibold text-[#292929] mb-1.5">বর্তমান চলমান ব্যাচ</p>
                      <div className="space-y-1">
                        {batches.map((b) => (
                          <div key={b.id} className="flex justify-between font-mono-num text-[11px]">
                            <span>{b.batchNumber} ({b.variantLabel})</span>
                            <span>
                              উৎপাদন: {formatDate(b.productionDate)} · মেয়াদ: {formatDate(b.expiryDate)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {infoTab === 'nutrition' && (
                <div className="grid grid-cols-2 gap-2.5 font-mono-num">
                  <div className="p-2.5 rounded bg-[#F7F2E8]">
                    <span className="block text-[11px] text-[#6B665D]">পরিবেশন মাপ</span>
                    <span className="font-semibold text-[#292929]">{product.nutrition.servingSize}</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#F7F2E8]">
                    <span className="block text-[11px] text-[#6B665D]">শক্তি</span>
                    <span className="font-semibold text-[#292929]">{product.nutrition.calories}</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#F7F2E8]">
                    <span className="block text-[11px] text-[#6B665D]">প্রোটিন</span>
                    <span className="font-semibold text-[#292929]">{product.nutrition.protein}</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#F7F2E8]">
                    <span className="block text-[11px] text-[#6B665D]">শর্করা</span>
                    <span className="font-semibold text-[#292929]">{product.nutrition.carbs}</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#F7F2E8]">
                    <span className="block text-[11px] text-[#6B665D]">চর্বি (ফ্যাট)</span>
                    <span className="font-semibold text-[#292929]">{product.nutrition.fat}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Frequently Bought Together */}
      {fbt.length > 0 && (
        <section className="mt-14 rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#292929]">
                একসাথে অনেকেই যা কিনছেন
              </h2>
              <p className="text-xs text-[#57544D] mt-1">
                {product.name}-এর সাথে মানানসই ঘরোয়া প্যান্ট্রি উপকরণ একসাথে কার্টে নিন।
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddBundle}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] whitespace-nowrap"
            >
              সবগুলো একসাথে কার্টে নিন
            </button>
          </div>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {fbt.map((item) => (
              <Link
                key={item.id}
                to={`/product/${item.slug}`}
                className="flex items-center gap-3 rounded-lg border border-[#E6DFD1] bg-[#FFFEFA] p-3 hover:border-[#254B38]"
              >
                <ResilientImage
                  src={item.images[0]}
                  alt={item.name}
                  className="w-16 h-16 rounded object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#292929] truncate">{item.name}</p>
                  <p className="text-xs text-[#6B665D]">{item.variants[0]?.weightLabel}</p>
                  <p className="font-mono-num text-xs font-semibold text-[#254B38] mt-0.5">
                    {formatBDT(item.variants[0]?.price || 0)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Reviews & Customer Q&A */}
      <section className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Reviews */}
        <div className="lg:col-span-7 space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#292929]">
            ক্রেতাদের রিভিউ ({toBnDigits(reviews.length)})
          </h2>

          <form
            onSubmit={handleSubmitReview}
            className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-[#292929]">আপনার রিভিউ লিখুন</h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#57544D]">রেটিং দিন:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  aria-label={`${toBnDigits(star)} স্টার`}
                >
                  <Star
                    className={`w-4 h-4 ${
                      star <= reviewRating ? 'fill-[#D9A441] text-[#D9A441]' : 'text-[#D8D0C0]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="শিরোনাম (যেমন: ঘ্রাণ ও প্যাকেজিং খুব ভালো ছিল)"
              className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="স্বাদ, মান ও ডেলিভারি সম্পর্কে আপনার অভিজ্ঞতা লিখুন..."
              className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C]"
            >
              {submittingReview ? 'জমা হচ্ছে...' : 'রিভিউ প্রকাশ করুন'}
            </button>
          </form>

          <div className="space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#6B665D]">
                এখনো কোনো রিভিউ জমা পড়েনি। এই পণ্যটি নিয়ে প্রথম মতামত দিন!
              </p>
            ) : (
              reviews.map((rev) => (
                <article key={rev.id} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-4">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1 text-[#D9A441]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-[#D9A441]" />
                      ))}
                    </div>
                    <span className="text-[#6B665D]">{formatDate(rev.createdAt)}</span>
                  </div>
                  <h4 className="mt-2 text-sm font-bold text-[#292929]">{rev.title}</h4>
                  <p className="mt-1 text-xs text-[#4F4B43] leading-relaxed">{rev.comment}</p>
                  <p className="mt-2 text-[11px] text-[#6B665D]">
                    {rev.userName} {rev.verifiedPurchase ? '· নিশ্চিতকৃত ক্রেতা' : ''}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>

        {/* Customer Q&A */}
        <div className="lg:col-span-5 space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#292929]">
            প্রশ্ন ও উত্তর
          </h2>

          <form
            onSubmit={handleSubmitQuestion}
            className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-[#292929]">উপাদান বা সংরক্ষণ নিয়ে প্রশ্ন করুন</h3>
            <textarea
              required
              rows={2}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="উৎপাদন, সংরক্ষণ বা উপাদান বিষয়ে কিছু জানতে চান?"
              className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={submittingQuestion}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#254B38] text-[#254B38] hover:bg-[#F7F2E8]"
            >
              {submittingQuestion ? 'জমা হচ্ছে...' : 'প্রশ্ন জমা দিন'}
            </button>
          </form>

          <div className="space-y-3">
            {questions.length === 0 ? (
              <p className="text-xs text-[#6B665D]">এই পণ্যে এখনো কোনো প্রশ্ন করা হয়নি।</p>
            ) : (
              questions.map((q) => (
                <div key={q.id} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#292929]">প্রশ্ন: {q.question}</p>
                  <p className="text-[11px] text-[#6B665D]">জিজ্ঞাসা করেছেন: {q.userName}</p>
                  {q.answer ? (
                    <p className="text-xs text-[#254B38] bg-[#F7F2E8] p-3 rounded-lg">
                      <span className="font-semibold">উত্তর ({q.answeredBy || 'মাটির স্বাদ টিম'}): </span>
                      {q.answer}
                    </p>
                  ) : (
                    <p className="text-[11px] italic text-[#8E887D]">আমাদের টিমের উত্তরের অপেক্ষায়</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 pt-10 border-t border-[#E6DFD1]">
          <h2 className="font-display text-2xl font-bold text-[#292929]">
            আপনার আরও পছন্দ হতে পারে
          </h2>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
