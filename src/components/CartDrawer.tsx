import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT, toBnDigits } from '../lib/api';
import { ResilientImage } from './ResilientImage';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    settings,
  } = useStore();

  const freeThreshold = settings?.freeShippingThreshold ?? 2000;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotal);
  const progressPct = Math.min(100, Math.round((cartSubtotal / freeThreshold) * 100));

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 bg-black/45"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-[#FFFEFA] border-l border-[#E6DFD1] h-full flex flex-col shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#E6DFD1] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#254B38]" />
                <h2 className="font-display text-lg font-bold text-[#292929]">
                  আপনার কার্ট
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="কার্ট বন্ধ করুন"
                className="p-2 rounded-lg text-[#57544D] hover:bg-[#F7F2E8] hover:text-[#292929]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cart.length > 0 && (
              <div className="px-6 py-3 bg-[#F7F2E8] border-b border-[#E6DFD1]">
                <p className="text-xs font-medium text-[#254B38]">
                  {remainingForFree === 0
                    ? 'অভিনন্দন! আপনি ফ্রি হোম ডেলিভারি সুবিধা পেয়েছেন।'
                    : `ফ্রি ডেলিভারির জন্য আর মাত্র ${formatBDT(remainingForFree)} টাকার পণ্য যোগ করুন`}
                </p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-[#DCE6D5] overflow-hidden">
                  <div
                    className="h-full bg-[#254B38] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {cart.length === 0 ? (
                <div className="py-16 text-center">
                  <ShoppingBag className="w-10 h-10 text-[#8E887D] mx-auto mb-3" strokeWidth={1.5} />
                  <p className="font-display text-lg font-semibold text-[#292929]">
                    আপনার কার্ট এখনো খালি
                  </p>
                  <p className="mt-1 text-sm text-[#57544D]">
                    খাঁটি মধু, ঘরোয়া আচার, গাওয়া ঘি এবং প্রিমিয়াম বাদাম দেখে নিন।
                  </p>
                  <Link
                    to="/shop"
                    onClick={() => setCartOpen(false)}
                    className="inline-block mt-5 px-5 py-2.5 text-xs font-semibold bg-[#254B38] text-[#FFFEFA] rounded-lg hover:bg-[#1D3C2C]"
                  >
                    পণ্য দেখুন
                  </Link>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="flex gap-3.5 pb-4 border-b border-[#EFEAE0] last:border-b-0"
                  >
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="w-20 h-20 rounded-lg overflow-hidden bg-[#F7F2E8] shrink-0"
                    >
                      <ResilientImage
                        src={item.image}
                        alt={item.productName}
                        className="w-full h-full object-cover"
                      />
                    </Link>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/product/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-sm font-semibold text-[#292929] hover:text-[#254B38] line-clamp-1"
                        >
                          {item.productName}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId, item.variantId)}
                          aria-label={`${item.productName} সরিয়ে ফেলুন`}
                          className="text-[#8E887D] hover:text-red-700 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-xs text-[#6B665D] mt-0.5">
                        {item.weightLabel} · প্রতি পিস {formatBDT(item.unitPrice)}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#E6DFD1] rounded-lg bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(item.productId, item.variantId, item.quantity - 1)
                            }
                            aria-label="পরিমাণ কমান"
                            className="p-1.5 text-[#3B3934] hover:bg-[#F7F2E8]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono-num px-3 text-xs font-semibold text-[#292929]">
                            {toBnDigits(item.quantity)}
                          </span>
                          <button
                            type="button"
                            disabled={item.quantity >= item.stock}
                            onClick={() =>
                              updateCartQuantity(item.productId, item.variantId, item.quantity + 1)
                            }
                            aria-label="পরিমাণ বাড়ান"
                            className="p-1.5 text-[#3B3934] hover:bg-[#F7F2E8] disabled:opacity-40"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="font-mono-num text-sm font-bold text-[#254B38]">
                          {formatBDT(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-[#E6DFD1] bg-[#F7F2E8] px-6 py-5 space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#57544D]">সর্বমোট মূল্য</span>
                  <span className="font-mono-num text-lg font-bold text-[#292929]">
                    {formatBDT(cartSubtotal)}
                  </span>
                </div>
                <p className="text-xs text-[#6B665D]">
                  ডেলিভারি চার্জ ও কুপন ছাড় চেকআউট পেজে হিসাব করা হবে। সারা বাংলাদেশে ক্যাশ অন ডেলিভারি সুবিধা রয়েছে।
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/cart"
                    onClick={() => setCartOpen(false)}
                    className="text-center px-4 py-2.5 text-xs font-semibold border border-[#254B38] text-[#254B38] rounded-lg hover:bg-[#DCE6D5]/40 transition-colors"
                  >
                    কার্ট দেখুন
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setCartOpen(false)}
                    className="text-center px-4 py-2.5 text-xs font-semibold bg-[#254B38] text-[#FFFEFA] rounded-lg hover:bg-[#1D3C2C] transition-colors"
                  >
                    অর্ডার সম্পন্ন করুন
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
