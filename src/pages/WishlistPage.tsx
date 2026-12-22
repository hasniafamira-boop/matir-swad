import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, formatBDT, toBnDigits } from '../lib/api';
import { ResilientImage } from '../components/ResilientImage';
import type { Product } from '../types';

export function WishlistPage() {
  const { user, wishlistIds, toggleWishlist, addToCart } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api
      .get('/wishlist')
      .then(({ data }) => setProducts(data.products || []))
      .finally(() => setLoading(false));
  }, [user, wishlistIds]);

  if (!user) {
    return (
      <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-20 text-center">
        <Heart className="w-12 h-12 text-[#8E887D] mx-auto mb-4" strokeWidth={1.5} />
        <h1 className="font-display text-3xl font-bold text-[#292929]">পছন্দের তালিকা</h1>
        <p className="mt-2 text-sm text-[#57544D]">
          আপনার পছন্দের ঘরোয়া খাবারগুলো সংরক্ষণ করতে অনুগ্রহ করে লগইন করুন।
        </p>
        <Link
          to="/auth"
          className="inline-block mt-6 px-6 py-3 text-xs font-semibold rounded-lg bg-[#254B38] text-white"
        >
          লগইন করুন
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display text-3xl font-bold text-[#292929]">
        পছন্দের তালিকা ({toBnDigits(products.length)})
      </h1>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-xl bg-[#F7F2E8] animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-12 text-center">
          <p className="font-display text-xl font-bold text-[#292929]">পছন্দের তালিকায় এখনো কোনো পণ্য নেই</p>
          <p className="mt-1 text-sm text-[#57544D]">যেকোনো পণ্যের হার্ট আইকনে ক্লিক করে এখানে সংরক্ষণ করতে পারেন।</p>
          <Link
            to="/shop"
            className="inline-block mt-5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white"
          >
            আমাদের পণ্য দেখুন
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const firstVar = product.variants[0];
            return (
              <div key={product.id} className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] overflow-hidden flex flex-col">
                <Link to={`/product/${product.slug}`} className="aspect-[4/3] bg-[#F7F2E8]">
                  <ResilientImage src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                </Link>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-[#6B665D] font-medium">{product.categoryName}</p>
                    <Link to={`/product/${product.slug}`} className="mt-1 block font-bold text-[#292929] hover:text-[#254B38]">
                      {product.name}
                    </Link>
                    {firstVar && (
                      <p className="mt-1 font-mono-num text-sm font-semibold text-[#254B38]">
                        {formatBDT(firstVar.price)} · {firstVar.weightLabel}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#EFEAE0] flex items-center gap-2">
                    {firstVar && (
                      <button
                        type="button"
                        disabled={firstVar.stock < 1}
                        onClick={() => {
                          addToCart(product, firstVar, 1, true);
                          void toggleWishlist(product.id);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C]"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        কার্টে নিন
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label="তালিকা থেকে সরান"
                      className="p-2 rounded-lg border border-[#E6DFD1] text-[#6B665D] hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
