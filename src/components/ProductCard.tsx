import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT, toBnDigits } from '../lib/api';
import type { Product } from '../types';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
  layout?: 'grid' | 'list';
}

export function ProductCard({ product, layout = 'grid' }: ProductCardProps) {
  const { addToCart, wishlistIds, toggleWishlist } = useStore();
  const [selectedVariantId, setSelectedVariantId] = useState<string>(product.variants[0]?.id || '');

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const isWishlisted = wishlistIds.includes(product.id);

  if (!variant) return null;

  const discountPercent =
    variant.originalPrice > variant.price
      ? Math.round(((variant.originalPrice - variant.price) / variant.originalPrice) * 100)
      : 0;

  const isOutOfStock = variant.stock < 1;

  if (layout === 'list') {
    return (
      <article className="group flex flex-col sm:flex-row gap-5 rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-4 transition-all duration-200 hover:border-[#C9BEA8]">
        <Link
          to={`/product/${product.slug}`}
          className="sm:w-56 aspect-[4/3] rounded-lg overflow-hidden bg-[#F7F2E8] shrink-0"
        >
          <ResilientImage
            src={product.images[0]}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="flex-1 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#6B665D]">
              <span className="font-medium">
                {product.categoryName} · {product.origin.split(',')[0].trim()}
              </span>
              {product.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[#795548] font-medium tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#D9A441] text-[#D9A441]" />
                  {toBnDigits(product.ratingAverage.toFixed(1))} ({toBnDigits(product.ratingCount)})
                </span>
              )}
            </div>

            <Link to={`/product/${product.slug}`} className="block mt-1.5">
              <h3 className="font-display text-lg font-bold text-[#292929] group-hover:text-[#254B38] transition-colors">
                {product.name}
              </h3>
            </Link>
            <p className="mt-1 text-sm text-[#57544D] line-clamp-2">{product.shortDescription}</p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    v.id === variant.id
                      ? 'bg-[#254B38] text-[#FFFEFA] border-[#254B38]'
                      : 'bg-[#F7F2E8] text-[#3B3934] border-[#E6DFD1] hover:border-[#254B38]'
                  }`}
                >
                  {v.weightLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#EFEAE0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-lg font-bold text-[#254B38]">
                {formatBDT(variant.price)}
              </span>
              {variant.originalPrice > variant.price && (
                <span className="font-mono-num text-xs text-[#8E887D] line-through">
                  {formatBDT(variant.originalPrice)}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="text-xs font-semibold text-[#9A5B13]">
                  {toBnDigits(discountPercent)}% ছাড়
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="পছন্দের তালিকায় রাখুন"
                className={`p-2 rounded-lg border transition-colors ${
                  isWishlisted
                    ? 'border-[#254B38] bg-[#DCE6D5]/50 text-[#254B38]'
                    : 'border-[#E6DFD1] text-[#57544D] hover:text-[#254B38]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#254B38]' : ''}`} />
              </button>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => addToCart(product, variant)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                {isOutOfStock ? 'স্টক শেষ' : 'কার্টে যোগ করুন'}
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9BEA8]">
      <div className="relative aspect-[4/3] bg-[#F7F2E8] overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <ResilientImage
            src={product.images[0]}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isWishlisted ? 'পছন্দের তালিকা থেকে সরান' : 'পছন্দের তালিকায় যোগ করুন'}
          className="absolute top-3 right-3 p-2 rounded-lg bg-[#FFFEFA]/90 border border-[#E6DFD1] text-[#3B3934] hover:text-[#254B38] transition-colors"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#254B38] text-[#254B38]' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B665D]">
            <span className="font-medium truncate">{product.categoryName}</span>
            {product.ratingCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[#795548] font-medium tabular-nums shrink-0">
                <Star className="w-3 h-3 fill-[#D9A441] text-[#D9A441]" />
                {toBnDigits(product.ratingAverage.toFixed(1))}
              </span>
            )}
          </div>

          <Link to={`/product/${product.slug}`} className="block mt-1">
            <h3 className="font-display text-[17px] font-bold text-[#292929] group-hover:text-[#254B38] transition-colors line-clamp-1">
              {product.name}
            </h3>
          </Link>

          <p className="mt-1 text-xs text-[#57544D] line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {product.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVariantId(v.id)}
                className={`px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                  v.id === variant.id
                    ? 'bg-[#254B38] text-[#FFFEFA] border-[#254B38]'
                    : 'bg-[#F7F2E8] text-[#3B3934] border-[#E6DFD1] hover:border-[#254B38]'
                }`}
              >
                {v.weightLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#EFEAE0] flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-base font-bold text-[#254B38]">
                {formatBDT(variant.price)}
              </span>
              {variant.originalPrice > variant.price && (
                <span className="font-mono-num text-xs text-[#8E887D] line-through">
                  {formatBDT(variant.originalPrice)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#6B665D] mt-0.5">
              {isOutOfStock
                ? 'স্টক শেষ'
                : discountPercent > 0
                ? `${toBnDigits(discountPercent)}% ছাড় · স্টকে ${toBnDigits(variant.stock)}টি`
                : `স্টকে আছে (${toBnDigits(variant.stock)}টি)`}
            </p>
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => addToCart(product, variant)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {isOutOfStock ? 'স্টক শেষ' : 'কার্টে নিন'}
          </button>
        </div>
      </div>
    </article>
  );
}
