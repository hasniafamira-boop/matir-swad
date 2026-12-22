import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, toBnDigits } from '../lib/api';
import { queryFallbackProducts } from '../lib/catalogFallback';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types';

export function ShopPage() {
  const { categories, recentlyViewedIds } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'popular');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [inStock, setInStock] = useState(searchParams.get('inStock') === 'true');
  const [onSale, setOnSale] = useState(searchParams.get('onSale') === 'true');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramCat = searchParams.get('category');
    const paramSearch = searchParams.get('search');
    const paramSort = searchParams.get('sort');
    if (paramCat !== null) setCategory(paramCat || 'all');
    if (paramSearch !== null) setSearch(paramSearch);
    if (paramSort !== null) setSort(paramSort || 'popular');
  }, [searchParams]);

  const fetchProducts = useCallback(
    async (targetPage: number, append: boolean) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (category && category !== 'all') params.set('category', category);
        if (sort) params.set('sort', sort);
        if (minPrice) params.set('minPrice', minPrice);
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (minRating) params.set('minRating', minRating);
        if (inStock) params.set('inStock', 'true');
        if (onSale) params.set('onSale', 'true');
        params.set('page', String(targetPage));
        params.set('limit', '9');

        const { data } = await api.get(`/products?${params.toString()}`);
        if (!data || typeof data !== 'object' || !Array.isArray(data.products)) {
          throw new Error('INVALID_PRODUCTS_RESPONSE');
        }
        const incoming: Product[] = data.products;
        setProducts((prev) => (append ? [...prev, ...incoming] : incoming));
        setPage(data.pagination?.page || targetPage);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalCount(data.pagination?.total ?? incoming.length);
        setHasMore(Boolean(data.pagination?.hasMore));
      } catch {
        const fallback = queryFallbackProducts({
          search,
          category,
          sort,
          minPrice,
          maxPrice,
          minRating,
          inStock,
          onSale,
          page: targetPage,
          limit: 9,
        });
        setProducts((prev) => (append ? [...prev, ...fallback.products] : fallback.products));
        setPage(fallback.pagination.page);
        setTotalPages(fallback.pagination.totalPages);
        setTotalCount(fallback.pagination.total);
        setHasMore(fallback.pagination.hasMore);
      } finally {
        setLoading(false);
      }
    },
    [category, inStock, maxPrice, minPrice, minRating, onSale, search, sort]
  );

  useEffect(() => {
    fetchProducts(1, false);
  }, [fetchProducts]);

  useEffect(() => {
    if (recentlyViewedIds.length === 0) return;
    api
      .get('/products?limit=40')
      .then(({ data }) => {
        const all: Product[] =
          data && typeof data === 'object' && Array.isArray(data.products)
            ? data.products
            : queryFallbackProducts({ limit: 40 }).products;
        const matched = recentlyViewedIds
          .map((id) => all.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p));
        setRecentProducts(matched.slice(0, 3));
      })
      .catch(() => {
        const all = queryFallbackProducts({ limit: 40 }).products;
        const matched = recentlyViewedIds
          .map((id) => all.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p));
        setRecentProducts(matched.slice(0, 3));
      });
  }, [recentlyViewedIds]);

  const resetAllFilters = () => {
    setSearch('');
    setCategory('all');
    setSort('popular');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setInStock(false);
    setOnSale(false);
    setSearchParams({});
  };

  return (
    <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E6DFD1]">
        <div>
          <p className="text-xs font-semibold text-[#795548]">মাটির স্বাদ · সম্পূর্ণ সংগ্রহ</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#292929]">
            আমাদের পণ্য
          </h1>
          <p className="mt-1 text-sm text-[#57544D] tabular-nums">
            মোট {toBnDigits(totalCount)}টি পণ্যের মধ্যে {toBnDigits(products.length)}টি প্রদর্শিত হচ্ছে
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#D8D0C0] bg-[#FFFEFA] text-[#292929]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            ফিল্টার
          </button>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="পণ্য সাজান"
            className="rounded-lg border border-[#D8D0C0] bg-[#FFFEFA] px-3 py-2 text-xs font-medium text-[#292929] focus:outline-none focus:border-[#254B38]"
          >
            <option value="popular">জনপ্রিয় অনুযায়ী</option>
            <option value="newest">নতুন পণ্য আগে</option>
            <option value="price_asc">দাম: কম থেকে বেশি</option>
            <option value="price_desc">দাম: বেশি থেকে কম</option>
            <option value="rating">সেরা রেটিং অনুযায়ী</option>
          </select>

          <div className="inline-flex rounded-lg border border-[#D8D0C0] bg-[#FFFEFA] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="গ্রিড ভিউ"
              className={`p-1.5 rounded-md ${
                viewMode === 'grid' ? 'bg-[#254B38] text-white' : 'text-[#57544D]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="লিস্ট ভিউ"
              className={`p-1.5 rounded-md ${
                viewMode === 'list' ? 'bg-[#254B38] text-white' : 'text-[#57544D]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filter Sidebar */}
        <aside
          className={`lg:col-span-3 space-y-6 ${filtersOpen ? 'block' : 'hidden lg:block'}`}
        >
          <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-5 space-y-6">
            <div>
              <label className="block text-xs font-semibold text-[#57544D] mb-2">
                পণ্য খুঁজুন
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E887D] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="মধু, আচার, ঘি, বাদাম..."
                  className="w-full rounded-lg border border-[#D8D0C0] bg-white pl-8 pr-3 py-2 text-xs text-[#292929] focus:outline-none focus:border-[#254B38]"
                />
              </div>
            </div>

            <div>
              <h2 className="text-xs font-semibold text-[#57544D] mb-2.5">
                ক্যাটাগরি
              </h2>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setCategory('all')}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    category === 'all'
                      ? 'bg-[#254B38] text-[#FFFEFA]'
                      : 'text-[#3B3934] hover:bg-[#F7F2E8]'
                  }`}
                >
                  সকল পণ্য
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.slug)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      category === cat.slug
                        ? 'bg-[#254B38] text-[#FFFEFA]'
                        : 'text-[#3B3934] hover:bg-[#F7F2E8]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-semibold text-[#57544D] mb-2">
                দামের সীমা (৳)
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="সর্বনিম্ন ৳"
                  className="rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono-num"
                />
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="সর্বোচ্চ ৳"
                  className="rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono-num"
                />
              </div>
            </div>

            <div>
              <h2 className="text-xs font-semibold text-[#57544D] mb-2">
                ক্রেতা রেটিং
              </h2>
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-full rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">সকল রেটিং</option>
                <option value="4.5">৪.৫ স্টার বা তার বেশি</option>
                <option value="4">৪.০ স্টার বা তার বেশি</option>
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#EFEAE0]">
              <label className="flex items-center gap-2 text-xs text-[#3B3934] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="accent-[#254B38]"
                />
                শুধুমাত্র স্টকে থাকা পণ্য
              </label>
              <label className="flex items-center gap-2 text-xs text-[#3B3934] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onSale}
                  onChange={(e) => setOnSale(e.target.checked)}
                  className="accent-[#254B38]"
                />
                শুধুমাত্র ডিসকাউন্ট অফার
              </label>
            </div>

            <button
              type="button"
              onClick={resetAllFilters}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#795548] border border-[#E6DFD1] rounded-lg hover:bg-[#F7F2E8]"
            >
              <X className="w-3.5 h-3.5" />
              সব ফিল্টার মুছুন
            </button>
          </div>
        </aside>

        {/* Product Results */}
        <div className="lg:col-span-9">
          {loading && products.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-96 rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] animate-pulse"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-12 text-center">
              <p className="font-display text-xl font-bold text-[#292929]">
                আপনার খোঁজা অনুযায়ী কোনো পণ্য পাওয়া যায়নি
              </p>
              <p className="mt-2 text-sm text-[#57544D]">
                দামের সীমা বা ক্যাটাগরি পরিবর্তন করে আবার চেষ্টা করুন।
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-5 px-5 py-2.5 text-xs font-semibold bg-[#254B38] text-[#FFFEFA] rounded-lg hover:bg-[#1D3C2C]"
              >
                সব পণ্য দেখুন
              </button>
            </div>
          ) : (
            <>
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
                    : 'space-y-4'
                }
              >
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} layout={viewMode} />
                ))}
              </div>

              {/* Pagination & Load More */}
              <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[#E6DFD1]">
                <p className="text-xs text-[#6B665D] tabular-nums">
                  পৃষ্ঠা {toBnDigits(page)} / {toBnDigits(totalPages)}
                </p>
                <div className="flex items-center gap-3">
                  {page > 1 && (
                    <button
                      type="button"
                      onClick={() => fetchProducts(page - 1, false)}
                      className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D8D0C0] bg-[#FFFEFA] hover:border-[#254B38]"
                    >
                      আগের পৃষ্ঠা
                    </button>
                  )}
                  {hasMore && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => fetchProducts(page + 1, true)}
                      className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-[#FFFEFA] hover:bg-[#1D3C2C] disabled:opacity-60"
                    >
                      {loading ? 'লোড হচ্ছে...' : 'আরও পণ্য দেখুন'}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Recently Viewed */}
      {recentProducts.length > 0 && (
        <section className="mt-16 pt-10 border-t border-[#E6DFD1]">
          <h2 className="font-display text-2xl font-bold text-[#292929]">
            সম্প্রতি দেখা পণ্য
          </h2>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
