import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, Sprout, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api, formatBDT, toBnDigits } from '../lib/api';
import { getFallbackSuggestions } from '../lib/catalogFallback';
import { ResilientImage } from './ResilientImage';

interface SearchSuggestion {
  id: string;
  name: string;
  slug: string;
  categoryName: string;
  image: string;
  minPrice: number;
}

export function Navbar() {
  const { user, banners, cartCount, setCartOpen, wishlistIds } = useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const navigate = useNavigate();
  const location = useLocation();

  const announcement = banners.find((b) => b.placement === 'announcement' && b.isActive);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/products/suggestions?q=${encodeURIComponent(trimmed)}`);
        if (data && typeof data === 'object' && Array.isArray(data.suggestions)) {
          setSuggestions(data.suggestions);
        } else {
          setSuggestions(getFallbackSuggestions(trimmed));
        }
      } catch {
        setSuggestions(getFallbackSuggestions(trimmed));
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchOpen(false);
    navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const navLinks = [
    { to: '/', label: 'হোম' },
    { to: '/shop', label: 'আমাদের পণ্য' },
    { to: '/collections', label: 'বিশেষ সংগ্রহ' },
    { to: '/about', label: 'আমাদের গল্প' },
    { to: '/track-order', label: 'অর্ডার ট্র্যাক করুন' },
    { to: '/contact', label: 'যোগাযোগ' },
  ];

  return (
    <div className="sticky top-0 z-40 no-print">
      {announcement && !bannerDismissed && (
        <div className="bg-[#254B38] text-[#FFFEFA] text-xs px-4 py-2 flex items-center justify-center gap-4">
          <Link to={announcement.ctaLink || '/shop'} className="truncate hover:underline font-medium">
            {announcement.title}
          </Link>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="নোটিশ বন্ধ করুন"
            className="text-[#DCE6D5] hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#FFFEFA]/95 backdrop-blur-md border-b border-[#E6DFD1]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
          {/* Refined Brand Mark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <span className="w-9 h-9 rounded-lg bg-[#254B38] text-[#D9A441] flex items-center justify-center shadow-xs group-hover:bg-[#1D3C2C] transition-colors">
              <Sprout className="w-5 h-5" strokeWidth={1.8} />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-xl font-bold text-[#254B38] tracking-tight">
                মাটির স্বাদ
              </span>
              <span className="text-[10px] font-sans-en uppercase tracking-[0.16em] text-[#6B665D] mt-0.5">
                Matir Swad
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-[14px] font-medium text-[#3B3934]">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                    active
                      ? 'text-[#254B38] border-[#254B38] font-semibold'
                      : 'border-transparent hover:text-[#254B38] hover:border-[#D9A441]/60'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Compact Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="পণ্য খুঁজুন"
              className="p-2 text-[#3B3934] hover:text-[#254B38] rounded-lg hover:bg-[#F7F2E8] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <Link
              to="/wishlist"
              aria-label="পছন্দের তালিকা"
              className="hidden sm:inline-flex items-center gap-1 p-2 text-[#3B3934] hover:text-[#254B38] rounded-lg hover:bg-[#F7F2E8] transition-colors"
            >
              <Heart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="font-mono-num text-xs font-semibold text-[#254B38]">
                  {toBnDigits(wishlistIds.length)}
                </span>
              )}
            </Link>

            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/auth'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#254B38] hover:bg-[#F7F2E8] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" />
              <span>{user ? (user.role === 'admin' ? 'অ্যাডমিন' : 'অ্যাকাউন্ট') : 'লগইন'}</span>
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#254B38] text-[#FFFEFA] rounded-lg hover:bg-[#1D3C2C] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>কার্ট</span>
              <span className="font-mono-num">({toBnDigits(cartCount)})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="মেনু"
              className="lg:hidden p-2 text-[#254B38] rounded-lg hover:bg-[#F7F2E8]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Live Search Expandable Bar */}
        {searchOpen && (
          <div className="border-t border-[#E6DFD1] bg-[#FFFEFA] px-4 sm:px-6 py-3">
            <div className="max-w-[720px] mx-auto relative">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="খাঁটি মধু, আমের আচার, গাওয়া ঘি বা বাদাম খুঁজুন..."
                  className="w-full rounded-lg border border-[#D8D0C0] bg-white px-4 py-2.5 text-sm text-[#292929] focus:outline-none focus:border-[#254B38]"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 text-xs font-semibold bg-[#254B38] text-[#FFFEFA] rounded-lg hover:bg-[#1D3C2C] whitespace-nowrap shrink-0"
                >
                  খুঁজুন
                </button>
              </form>

              {suggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] shadow-lg overflow-hidden z-50">
                  {suggestions.map((item) => (
                    <Link
                      key={item.id}
                      to={`/product/${item.slug}`}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#F7F2E8] border-b last:border-b-0 border-[#EFEAE0]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ResilientImage
                          src={item.image}
                          alt={item.name}
                          className="w-10 h-10 rounded object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#292929] truncate">{item.name}</p>
                          <p className="text-xs text-[#6B665D]">{item.categoryName}</p>
                        </div>
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-[#254B38] shrink-0">
                        {formatBDT(item.minPrice)} থেকে
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav className="lg:hidden border-t border-[#E6DFD1] bg-[#FFFEFA] px-4 py-4 flex flex-col gap-1.5 text-sm font-medium text-[#292929]">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-[#F7F2E8]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/wishlist"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 px-3 rounded-lg hover:bg-[#F7F2E8]"
            >
              পছন্দের তালিকা ({toBnDigits(wishlistIds.length)})
            </Link>
            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/auth'}
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 py-2.5 px-3 rounded-lg bg-[#F7F2E8] text-[#254B38] font-semibold"
            >
              {user
                ? user.role === 'admin'
                  ? 'অ্যাডমিন প্যানেল'
                  : 'আমার অ্যাকাউন্ট'
                : 'লগইন / অ্যাকাউন্ট তৈরি করুন'}
            </Link>
          </nav>
        )}
      </header>
    </div>
  );
}
