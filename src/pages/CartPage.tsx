import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage, formatBDT, toBnDigits } from '../lib/api';
import { ResilientImage } from '../components/ResilientImage';

export function CartPage() {
  const { cart, cartSubtotal, updateCartQuantity, removeFromCart, settings, notify } = useStore();
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; message: string } | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const freeThreshold = settings?.freeShippingThreshold ?? 2000;
  const defaultZoneFee = settings?.deliveryZones?.[0]?.fee ?? 80;
  const estimatedShipping =
    cartSubtotal - (appliedCoupon?.discount || 0) >= freeThreshold ? 0 : defaultZoneFee;
  const estimatedTotal = Math.max(0, cartSubtotal - (appliedCoupon?.discount || 0) + estimatedShipping);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setCheckingCoupon(true);
    try {
      const { data } = await api.post('/coupons/validate', {
        code: couponCode.trim(),
        items: cart.map((c) => ({ productId: c.productId, variantId: c.variantId, quantity: c.quantity })),
      });
      setAppliedCoupon(data);
      notify(data.message);
    } catch (err) {
      setAppliedCoupon(null);
      notify(extractErrorMessage(err), 'error');
    } finally {
      setCheckingCoupon(false);
    }
  };

  if (cart.length === 0) {
    return (
      <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-20 text-center">
        <ShoppingBag className="w-12 h-12 text-[#8E887D] mx-auto mb-4" strokeWidth={1.5} />
        <h1 className="font-display text-3xl font-bold text-[#292929]">আপনার কার্ট এখনো খালি</h1>
        <p className="mt-2 text-sm text-[#57544D]">
          খাঁটি মধু, রোদে শুকানো আমের আচার এবং দানাদার গাওয়া ঘি দেখে নিতে আমাদের শপ ঘুরে আসুন।
        </p>
        <Link
          to="/shop"
          className="inline-block mt-6 px-6 py-3 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C]"
        >
          পণ্য দেখুন
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display text-3xl font-bold text-[#292929]">শপিং কার্ট</h1>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] divide-y divide-[#EFEAE0]">
          {cart.map((item) => (
            <div key={`${item.productId}-${item.variantId}`} className="p-5 flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
              <div className="flex items-center gap-4 min-w-0">
                <Link to={`/product/${item.slug}`} className="w-20 h-20 rounded-lg overflow-hidden bg-[#F7F2E8] shrink-0">
                  <ResilientImage src={item.image} alt={item.productName} className="w-full h-full object-cover" />
                </Link>
                <div className="min-w-0">
                  <p className="text-xs text-[#6B665D] font-medium">{item.categoryName}</p>
                  <Link to={`/product/${item.slug}`} className="text-base font-bold text-[#292929] hover:text-[#254B38] truncate block">
                    {item.productName}
                  </Link>
                  <p className="text-xs text-[#57544D] mt-0.5">
                    ওজন: {item.weightLabel} · প্রতি পিস {formatBDT(item.unitPrice)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-5">
                <div className="inline-flex items-center rounded-lg border border-[#D8D0C0] bg-white">
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity - 1)}
                    aria-label="পরিমাণ কমান"
                    className="p-2 hover:bg-[#F7F2E8]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono-num px-3 text-xs font-semibold">
                    {toBnDigits(item.quantity)}
                  </span>
                  <button
                    type="button"
                    disabled={item.quantity >= item.stock}
                    onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity + 1)}
                    aria-label="পরিমাণ বাড়ান"
                    className="p-2 hover:bg-[#F7F2E8] disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span className="font-mono-num text-sm font-bold text-[#254B38] w-24 text-right">
                  {formatBDT(item.unitPrice * item.quantity)}
                </span>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.productId, item.variantId)}
                  aria-label="পণ্য সরিয়ে ফেলুন"
                  className="text-[#8E887D] hover:text-red-700 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4 rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#292929]">অর্ডারের হিসাব</h2>

          <form onSubmit={handleApplyCoupon} className="space-y-2">
            <label className="text-xs font-semibold text-[#3B3934] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              প্রোমো / কুপন কোড
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="WELCOME10"
                className="flex-1 min-w-0 rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-xs font-mono-num uppercase"
              />
              <button
                type="submit"
                disabled={checkingCoupon}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#254B38] text-[#254B38] hover:bg-[#254B38] hover:text-white transition-colors"
              >
                {checkingCoupon ? '...' : 'প্রয়োগ করুন'}
              </button>
            </div>
            {appliedCoupon && (
              <p className="text-xs font-medium text-[#254B38]">{appliedCoupon.message}</p>
            )}
          </form>

          <div className="space-y-2.5 text-sm border-t border-[#E6DFD1] pt-4">
            <div className="flex justify-between text-[#57544D]">
              <span>উপমোট</span>
              <span className="font-mono-num font-medium text-[#292929]">{formatBDT(cartSubtotal)}</span>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between text-[#254B38]">
                <span>কুপন ছাড় ({appliedCoupon.code})</span>
                <span className="font-mono-num font-medium">-{formatBDT(appliedCoupon.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#57544D]">
              <span>আনুমানিক ডেলিভারি (ঢাকার মধ্যে)</span>
              <span className="font-mono-num font-medium text-[#292929]">
                {estimatedShipping === 0 ? 'ফ্রি' : formatBDT(estimatedShipping)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#292929] pt-3 border-t border-[#E6DFD1]">
              <span>সর্বমোট</span>
              <span className="font-mono-num text-[#254B38]">{formatBDT(estimatedTotal)}</span>
            </div>
          </div>

          <Link
            to={appliedCoupon ? `/checkout?coupon=${encodeURIComponent(appliedCoupon.code)}` : '/checkout'}
            className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] transition-colors"
          >
            অর্ডার সম্পন্ন করুন
            <ArrowRight className="w-4 h-4" />
          </Link>
        </aside>
      </div>
    </main>
  );
}
