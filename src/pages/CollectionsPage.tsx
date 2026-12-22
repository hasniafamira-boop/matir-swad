import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from '../components/ResilientImage';
import { toBnDigits } from '../lib/api';

export function CollectionsPage() {
  const { categories } = useStore();

  return (
    <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-12">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold text-[#795548]">
          সকল ঘরোয়া সংগ্রহ ({toBnDigits(categories.length)}টি ক্যাটাগরি)
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#292929]">
          আমাদের বিশেষ সংগ্রহ
        </h1>
        <p className="mt-3 text-sm text-[#57544D] leading-relaxed">
          সাতক্ষীরার বুনো মধু থেকে শুরু করে চাঁপাইনবাবগঞ্জের রোদে শুকানো আমের আচার, পাবনার দানাদার গাওয়া ঘি ও বাছাইকৃত বাদাম—পছন্দমতো বিভাগ বেছে নিন।
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/shop?category=${cat.slug}`}
            className="group rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-[#254B38]"
          >
            <div className="aspect-[4/3] bg-[#F7F2E8] overflow-hidden">
              <ResilientImage
                src={cat.image}
                alt={cat.name}
                fallbackLabel={cat.name}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#292929] group-hover:text-[#254B38]">
                  {cat.name}
                </h2>
                <p className="mt-1.5 text-xs text-[#57544D] leading-relaxed">
                  {cat.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#254B38]">
                সংগ্রহটি দেখুন
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
