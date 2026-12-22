import { useState } from 'react';
import { CheckCircle2, Clock, Download, Edit3, Plus, Printer, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  api,
  extractErrorMessage,
  formatBDT,
  formatDate,
  getDeliveryChargeLabel,
  ORDER_STATUS_BN,
  PAYMENT_METHOD_BN,
  PAYMENT_STATUS_BN,
  toBnDigits,
} from '../../lib/api';
import { ResilientImage } from '../ResilientImage';
import type { Category, Order, OrderStatus, PaymentStatus, Product, ProductBatch, ProductVariant } from '../../types';

const DEFAULT_REAL_FOOD_PHOTO = '/assets/media/honey-pour.jpg';

interface ProductsModuleProps {
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}

export function AdminProductsModule({ products, categories, onRefresh }: ProductsModuleProps) {
  const { confirmAction, notify, refreshBootstrap } = useStore();
  const [editing, setEditing] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [name, setName] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [origin, setOrigin] = useState('বাংলাদেশ');
  const [shelfLife, setShelfLife] = useState('১২ মাস');
  const [storageInstructions, setStorageInstructions] = useState('শুকনো ও ঠান্ডা স্থানে ঢাকনা শক্ত করে বন্ধ রাখুন।');
  const [ingredientsText, setIngredientsText] = useState('');
  const [allergensText, setAllergensText] = useState('নেই');
  const [imageUrl, setImageUrl] = useState(DEFAULT_REAL_FOOD_PHOTO);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [variants, setVariants] = useState<ProductVariant[]>([
    { id: 'v-new-1', weightLabel: '২৫০ গ্রাম', grams: 250, sku: 'MS-NEW-250', price: 450, originalPrice: 500, stock: 20, lowStockThreshold: 5 },
  ]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setShortDescription('');
    setDescription('');
    setCategoryId(categories[0]?.id || '');
    setOrigin('বাংলাদেশ');
    setShelfLife('১২ মাস');
    setStorageInstructions('শুকনো ও ঠান্ডা স্থানে ঢাকনা শক্ত করে বন্ধ রাখুন।');
    setIngredientsText('');
    setAllergensText('নেই');
    setImageUrl(DEFAULT_REAL_FOOD_PHOTO);
    setIsFeatured(false);
    setIsBestSeller(false);
    setIsNewArrival(true);
    setVariants([
      {
        id: `v-${Date.now()}`,
        weightLabel: '২৫০ গ্রাম',
        grams: 250,
        sku: `MS-${Math.floor(100 + Math.random() * 900)}`,
        price: 450,
        originalPrice: 500,
        stock: 20,
        lowStockThreshold: 5,
      },
    ]);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setCategoryId(p.categoryId);
    setOrigin(p.origin);
    setShelfLife(p.shelfLife);
    setStorageInstructions(p.storageInstructions);
    setIngredientsText(p.ingredients.join(', '));
    setAllergensText(p.allergens.join(', '));
    setImageUrl(p.images[0] || DEFAULT_REAL_FOOD_PHOTO);
    setIsFeatured(p.isFeatured);
    setIsBestSeller(p.isBestSeller);
    setIsNewArrival(p.isNewArrival);
    setVariants(p.variants);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('image', file);
    setUploading(true);
    try {
      const { data } = await api.post('/admin/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImageUrl(data.url);
      notify('ছবি সফলভাবে আপলোড হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      shortDescription,
      description,
      categoryId,
      origin,
      shelfLife,
      storageInstructions,
      ingredients: ingredientsText.split(',').map((s) => s.trim()).filter(Boolean),
      allergens: allergensText.split(',').map((s) => s.trim()).filter(Boolean),
      images: [imageUrl].filter(Boolean),
      isFeatured,
      isBestSeller,
      isNewArrival,
      variants,
    };

    try {
      if (editing) {
        await api.put(`/admin/products/${editing.id}`, payload);
        notify('পণ্যের তথ্য হালনাগাদ হয়েছে।');
      } else {
        await api.post('/admin/products', payload);
        notify('নতুন পণ্য যোগ করা হয়েছে।');
      }
      setModalOpen(false);
      await onRefresh();
      await refreshBootstrap();
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleDelete = (p: Product) => {
    confirmAction({
      title: `${p.name} মুছে ফেলবেন?`,
      message: 'এই পণ্যটি দোকানের তালিকা থেকে স্থায়ীভাবে মুছে যাবে।',
      confirmLabel: 'মুছে ফেলুন',
      danger: true,
      onConfirm: async () => {
        try {
          await api.delete(`/admin/products/${p.id}`);
          await onRefresh();
          await refreshBootstrap();
          notify('পণ্য মুছে ফেলা হয়েছে।');
        } catch (err) {
          notify(extractErrorMessage(err), 'error');
        }
      },
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-[#292929]">
          পণ্যের তালিকা ({toBnDigits(products.length)}টি)
        </h2>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#254B38] text-white hover:bg-[#1C3A2B] transition-colors"
        >
          <Plus className="w-4 h-4" />
          নতুন পণ্য যোগ করুন
        </button>
      </div>

      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F2E8] border-b border-[#E5DEC9] text-[#555555]">
            <tr>
              <th className="py-3 px-4 font-semibold">পণ্য</th>
              <th className="py-3 px-4 font-semibold">ক্যাটাগরি</th>
              <th className="py-3 px-4 text-right font-semibold">ওজন / মূল্য</th>
              <th className="py-3 px-4 text-right font-semibold">মোট স্টক</th>
              <th className="py-3 px-4 text-right font-semibold">বিক্রি</th>
              <th className="py-3 px-4 text-right font-semibold">ব্যবস্থাপনা</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {products.map((p) => {
              const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
              const minPrice = Math.min(...p.variants.map((v) => v.price));
              return (
                <tr key={p.id} className="hover:bg-[#F7F2E8]/40">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <ResilientImage
                        src={p.images[0]}
                        alt={p.name}
                        className="w-10 h-10 rounded-lg object-cover border border-[#E5DEC9] shrink-0"
                      />
                      <span className="font-semibold text-[#292929]">{p.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#555555]">{p.categoryName}</td>
                  <td className="py-3 px-4 text-right">
                    {toBnDigits(p.variants.length)}টি প্যাক · {formatBDT(minPrice)} থেকে
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-[#292929]">
                    {toBnDigits(totalStock)} টি
                  </td>
                  <td className="py-3 px-4 text-right text-[#555555]">
                    {toBnDigits(p.soldCount)} টি
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label="সম্পাদনা"
                        className="p-1.5 rounded-lg hover:bg-[#F7F2E8] text-[#254B38]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        aria-label="মুছে ফেলুন"
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="w-full max-w-2xl rounded-2xl bg-[#FFFEFA] border border-[#E5DEC9] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
              <h3 className="font-display text-xl font-bold text-[#292929]">
                {editing ? `সম্পাদনা: ${editing.name}` : 'নতুন ঘরোয়া পণ্য যোগ করুন'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-[#F7F2E8] text-[#555555]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#292929] mb-1">পণ্যের নাম *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold text-[#292929] mb-1">ক্যাটাগরি *</label>
                <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] px-3 py-2 bg-white text-sm">
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#292929] mb-1">উৎস / অঞ্চল</label>
                <input value={origin} onChange={(e) => setOrigin(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#292929] mb-1">সংক্ষিপ্ত বিবরণ *</label>
                <input required value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#292929] mb-1">বিস্তারিত বিবরণ</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold text-[#292929] mb-1">উপাদান (কমা দিয়ে আলাদা করুন)</label>
                <input value={ingredientsText} onChange={(e) => setIngredientsText(e.target.value)} placeholder="খাঁটি মধু, খাঁটি সরিষার তেল" className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-[#292929] mb-1">অ্যালার্জেন সতর্কতা</label>
                <input value={allergensText} onChange={(e) => setAllergensText(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-[#292929] mb-1">মেয়াদকাল</label>
                <input value={shelfLife} onChange={(e) => setShelfLife(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-[#292929] mb-1">সংরক্ষণ নির্দেশনা</label>
                <input value={storageInstructions} onChange={(e) => setStorageInstructions(e.target.value)} className="w-full rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#292929] mb-1">পণ্যের ছবি (লিংক অথবা আপলোড করুন)</label>
                <div className="flex items-center gap-2">
                  <ResilientImage src={imageUrl} alt="প্রিভিউ" className="w-10 h-10 rounded-lg object-cover border border-[#E5DEC9] shrink-0" />
                  <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="flex-1 rounded-xl border border-[#D8D0C0] bg-white px-3 py-2" />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#254B38] text-[#254B38] font-semibold cursor-pointer hover:bg-[#F7F2E8] shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 text-xs pt-1 text-[#292929]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="accent-[#254B38]" /> বিশেষ সংগ্রহ
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} className="accent-[#254B38]" /> জনপ্রিয় পণ্য
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} className="accent-[#254B38]" /> নতুন সংযোজন
              </label>
            </div>

            <div className="border-t border-[#EFE8D8] pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#292929]">ওজন ও মূল্যের প্যাক</span>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [
                      ...prev,
                      { id: `v-${Date.now()}`, weightLabel: '৫০০ গ্রাম', grams: 500, sku: `MS-${prev.length + 1}`, price: 850, originalPrice: 950, stock: 15, lowStockThreshold: 5 },
                    ])
                  }
                  className="text-xs font-semibold text-[#254B38] hover:underline"
                >
                  + নতুন প্যাক যোগ করুন
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2 text-[11px] font-semibold text-[#666666] px-0.5">
                <span>ওজন</span>
                <span>বিক্রয়মূল্য (৳)</span>
                <span>পূর্বমূল্য (৳)</span>
                <span>স্টক</span>
                <span>কোড (SKU)</span>
              </div>
              {variants.map((v, idx) => (
                <div key={v.id} className="grid grid-cols-5 gap-2 text-xs">
                  <input value={v.weightLabel} onChange={(e) => setVariants((prev) => prev.map((item, i) => (i === idx ? { ...item, weightLabel: e.target.value } : item)))} placeholder="৫০০ গ্রাম" className="rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5" />
                  <input type="number" value={v.price} onChange={(e) => setVariants((prev) => prev.map((item, i) => (i === idx ? { ...item, price: Number(e.target.value) } : item)))} placeholder="মূল্য ৳" className="rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5" />
                  <input type="number" value={v.originalPrice} onChange={(e) => setVariants((prev) => prev.map((item, i) => (i === idx ? { ...item, originalPrice: Number(e.target.value) } : item)))} placeholder="পূর্বমূল্য ৳" className="rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5" />
                  <input type="number" value={v.stock} onChange={(e) => setVariants((prev) => prev.map((item, i) => (i === idx ? { ...item, stock: Number(e.target.value) } : item)))} placeholder="স্টক" className="rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5" />
                  <input value={v.sku} onChange={(e) => setVariants((prev) => prev.map((item, i) => (i === idx ? { ...item, sku: e.target.value } : item)))} placeholder="SKU" className="rounded-lg border border-[#D8D0C0] bg-white px-2.5 py-1.5" />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#EFE8D8]">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#D8D0C0] text-[#555555]">বাতিল</button>
              <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-xl bg-[#254B38] text-white hover:bg-[#1C3A2B]">সংরক্ষণ করুন</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminCategoriesModule({
  categories,
  onRefresh,
}: {
  categories: Category[];
  onRefresh: () => Promise<void>;
}) {
  const { confirmAction, notify, refreshBootstrap } = useStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', { name, description });
      setName('');
      setDescription('');
      await onRefresh();
      await refreshBootstrap();
      notify('নতুন ক্যাটাগরি যোগ করা হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleDelete = (cat: Category) => {
    confirmAction({
      title: `${cat.name} মুছে ফেলবেন?`,
      message: 'যে ক্যাটাগরির অধীনে পণ্য রয়েছে সেটি মুছে ফেলা যাবে না।',
      confirmLabel: 'মুছে ফেলুন',
      danger: true,
      onConfirm: async () => {
        try {
          await api.delete(`/admin/categories/${cat.id}`);
          await onRefresh();
          await refreshBootstrap();
          notify('ক্যাটাগরি মুছে ফেলা হয়েছে।');
        } catch (err) {
          notify(extractErrorMessage(err), 'error');
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-[#292929]">
        পণ্যের ক্যাটাগরি ({toBnDigits(categories.length)}টি)
      </h2>

      <form onSubmit={handleCreate} className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="নতুন ক্যাটাগরির নাম"
          className="sm:col-span-4 rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2 text-xs"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="সংক্ষিপ্ত বিবরণ"
          className="sm:col-span-6 rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2 text-xs"
        />
        <button type="submit" className="sm:col-span-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#254B38] text-white hover:bg-[#1C3A2B]">
          যোগ করুন
        </button>
      </form>

      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] divide-y divide-[#EFE8D8]">
        {categories.map((cat) => (
          <div key={cat.id} className="p-4 flex items-center justify-between gap-4 text-xs">
            <div>
              <p className="font-semibold text-[#292929] text-sm">{cat.name}</p>
              <p className="text-[#666666] mt-0.5">{cat.description}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await api.put(`/admin/categories/${cat.id}`, { isActive: !cat.isActive });
                  await onRefresh();
                  await refreshBootstrap();
                  notify('ক্যাটাগরির অবস্থা পরিবর্তিত হয়েছে।');
                }}
                className={`px-3 py-1 rounded-lg border font-semibold ${
                  cat.isActive ? 'border-[#254B38] text-[#254B38] bg-[#F7F2E8]' : 'border-[#D8D0C0] text-[#777777]'
                }`}
              >
                {cat.isActive ? 'সক্রিয়' : 'লুকানো'}
              </button>
              <button type="button" onClick={() => handleDelete(cat)} aria-label="মুছে ফেলুন" className="text-red-700 p-1.5 rounded-lg hover:bg-red-50">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
];

export function AdminOrdersModule({
  orders,
  onRefresh,
}: {
  orders: Order[];
  onRefresh: () => Promise<void>;
}) {
  const { notify } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const pendingApprovals = orders.filter(
    (o) => o.deliveryChargeStatus === 'Pending' && !['Cancelled', 'Refunded'].includes(o.orderStatus)
  );

  const handleDeliveryChargeDecision = async (orderId: string, orderNumber: string, status: 'Approved' | 'Rejected') => {
    setApprovingId(orderId);
    try {
      const { data } = await api.put(`/admin/orders/${orderId}/delivery-charge`, { status });
      await onRefresh();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(data.order);
      }
      notify(
        status === 'Approved'
          ? `${orderNumber}: Delivery charge approved — status updated to Delivery Successful.`
          : `${orderNumber}: Delivery charge marked as rejected (Delivery Pending).`
      );
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
    if (search.trim()) {
      return `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.deliveryChargeTransactionId || ''}`
        .toLowerCase()
        .includes(search.toLowerCase());
    }
    return true;
  });

  const exportCsv = () => {
    const header = 'OrderNumber,Date,Customer,Phone,PaymentMethod,PaymentStatus,OrderStatus,GrandTotal\n';
    const rows = filtered
      .map(
        (o) =>
          `${o.orderNumber},${o.createdAt},"${o.customerName}",${o.customerPhone},${o.paymentMethod},${o.paymentStatus},${o.orderStatus},${o.grandTotal}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matir-swad-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-[#292929]">
          অর্ডারসমূহ ({toBnDigits(filtered.length)}টি)
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="অর্ডার নং, ফোন বা নাম খুঁজুন..."
            className="rounded-xl border border-[#D8D0C0] bg-white px-3.5 py-2 text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#D8D0C0] bg-white px-3 py-2 text-xs"
          >
            <option value="all">সকল অবস্থা</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{ORDER_STATUS_BN[s]}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#254B38] text-[#254B38] bg-[#FFFEFA] hover:bg-[#F7F2E8]"
          >
            <Download className="w-3.5 h-3.5" />
            সিএসভি ডাউনলোড
          </button>
        </div>
      </div>

      {pendingApprovals.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-red-900">
            <Clock className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              <strong>{pendingApprovals.length}</strong> COD order{pendingApprovals.length > 1 ? 's' : ''} awaiting advance delivery charge approval (<strong>Delivery Pending</strong>).
            </span>
          </div>
          <span className="text-[11px] font-semibold text-red-700">
            Review Sender Number & TrxID below, then click Approve.
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F2E8] border-b border-[#E5DEC9] text-[#555555]">
            <tr>
              <th className="py-3 px-4 font-semibold">অর্ডার নম্বর</th>
              <th className="py-3 px-4 font-semibold">ক্রেতার তথ্য</th>
              <th className="py-3 px-4 font-semibold">পেমেন্ট অবস্থা</th>
              <th className="py-3 px-4 font-semibold">Delivery Charge Approval</th>
              <th className="py-3 px-4 font-semibold">অর্ডার অবস্থা</th>
              <th className="py-3 px-4 text-right font-semibold">মোট মূল্য</th>
              <th className="py-3 px-4 text-right font-semibold">চালান</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {filtered.map((o) => {
              const dcLabel = getDeliveryChargeLabel(o.deliveryChargeStatus);
              return (
                <tr key={o.id} className="hover:bg-[#F7F2E8]/40">
                  <td className="py-3 px-4 font-semibold text-[#254B38]">
                    <p>{o.orderNumber}</p>
                    <p className="text-[11px] font-normal text-[#666666]">{formatDate(o.createdAt)}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#292929]">{o.customerName}</p>
                    <p className="text-[#666666]">{o.customerPhone}</p>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={o.paymentStatus}
                      onChange={async (e) => {
                        await api.put(`/admin/orders/${o.id}/payment`, { paymentStatus: e.target.value as PaymentStatus });
                        await onRefresh();
                        notify(`${o.orderNumber} এর পেমেন্ট অবস্থা হালনাগাদ হয়েছে।`);
                      }}
                      className="rounded-lg border border-[#D8D0C0] px-2 py-1.5 text-xs bg-white"
                    >
                      {(['Pending', 'Paid', 'Failed', 'Refunded'] as PaymentStatus[]).map((ps) => (
                        <option key={ps} value={ps}>
                          {PAYMENT_METHOD_BN[o.paymentMethod]}: {PAYMENT_STATUS_BN[ps]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    {o.deliveryChargeStatus && o.deliveryChargeStatus !== 'Not Required' ? (
                      <div className="space-y-1.5 min-w-[180px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                              o.deliveryChargeStatus === 'Approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {o.deliveryChargeStatus === 'Approved' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            {dcLabel}
                          </span>
                          <span className="font-mono-num text-[11px] text-[#555555]">
                            {formatBDT(o.deliveryChargeAmount ?? o.shippingFee)}
                          </span>
                        </div>
                        {(o.deliveryChargeSenderPhone || o.deliveryChargeTransactionId) && (
                          <p className="text-[11px] text-[#444444] font-mono-num leading-tight">
                            {o.deliveryChargePaymentMethod || 'bKash/Nagad'} · {o.deliveryChargeSenderPhone || '—'} · Trx: <strong>{o.deliveryChargeTransactionId || '—'}</strong>
                          </p>
                        )}
                        {o.deliveryChargeStatus !== 'Approved' && (
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              disabled={approvingId === o.id}
                              onClick={() => void handleDeliveryChargeDecision(o.id, o.orderNumber, 'Approved')}
                              className="px-2.5 py-1 rounded-lg bg-[#254B38] text-white text-[11px] font-semibold hover:bg-[#1C3A2B] disabled:opacity-60"
                            >
                              {approvingId === o.id ? '...' : 'Approve'}
                            </button>
                            {o.deliveryChargeStatus === 'Pending' && (
                              <button
                                type="button"
                                disabled={approvingId === o.id}
                                onClick={() => void handleDeliveryChargeDecision(o.id, o.orderNumber, 'Rejected')}
                                className="px-2 py-1 rounded-lg border border-red-200 text-red-700 text-[11px] font-semibold hover:bg-red-50"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#888888]">Not required</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={o.orderStatus}
                      onChange={async (e) => {
                        await api.put(`/admin/orders/${o.id}/status`, { orderStatus: e.target.value });
                        await onRefresh();
                        notify(`অর্ডার ${o.orderNumber} হালনাগাদ হয়েছে।`);
                      }}
                      className="rounded-lg border border-[#D8D0C0] px-2 py-1.5 text-xs bg-white font-medium"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>{ORDER_STATUS_BN[st]}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-[#292929]">{formatBDT(o.grandTotal)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(o)}
                      className="text-[#254B38] font-semibold hover:underline"
                    >
                      দেখুন / প্রিন্ট
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#666666]">
                  কোনো অর্ডার পাওয়া যায়নি।
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-[#FFFEFA] border border-[#E5DEC9] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFE8D8] pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#292929]">চালান (ইনভয়েস) #{selectedOrder.orderNumber}</h3>
                <p className="text-xs text-[#666666]">মাটির স্বাদ — খাঁটি ঘরোয়া ও প্রাকৃতিক খাদ্য</p>
              </div>
              <div className="flex gap-2 no-print">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#D8D0C0] rounded-xl font-medium hover:bg-[#F7F2E8]">
                  <Printer className="w-3.5 h-3.5" /> প্রিন্ট করুন
                </button>
                <button type="button" onClick={() => setSelectedOrder(null)} className="px-3 py-1.5 text-xs bg-[#254B38] text-white rounded-xl font-semibold">
                  বন্ধ করুন
                </button>
              </div>
            </div>
            <div className="text-xs space-y-1 bg-[#F7F2E8]/60 p-3.5 rounded-xl">
              <p className="font-semibold text-[#292929]">ক্রেতা: {selectedOrder.customerName} ({selectedOrder.customerPhone})</p>
              <p className="text-[#555555]">
                ঠিকানা: {selectedOrder.shippingAddress.street}, {selectedOrder.shippingAddress.area}, {selectedOrder.shippingAddress.district}, {selectedOrder.shippingAddress.city}
              </p>
              <p className="text-[#555555]">তারিখ: {formatDate(selectedOrder.createdAt)} · পেমেন্ট: {PAYMENT_METHOD_BN[selectedOrder.paymentMethod]} ({PAYMENT_STATUS_BN[selectedOrder.paymentStatus]})</p>
              {(selectedOrder.paymentSenderPhone || selectedOrder.paymentTransactionId) && (
                <p className="text-[#254B38] font-medium pt-0.5 font-mono-num">
                  প্রেরক নম্বর: {selectedOrder.paymentSenderPhone || '—'} · TrxID: {selectedOrder.paymentTransactionId || '—'}
                </p>
              )}
              {selectedOrder.deliveryChargeStatus && selectedOrder.deliveryChargeStatus !== 'Not Required' && (
                <div className="mt-2 pt-2 border-t border-[#E5DEC9] flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#292929]">
                      Advance Delivery Charge ({formatBDT(selectedOrder.deliveryChargeAmount ?? selectedOrder.shippingFee)}):{' '}
                      <span className={selectedOrder.deliveryChargeStatus === 'Approved' ? 'text-emerald-700' : 'text-red-600'}>
                        {getDeliveryChargeLabel(selectedOrder.deliveryChargeStatus)}
                      </span>
                    </p>
                    <p className="font-mono-num text-[#555555]">
                      {selectedOrder.deliveryChargePaymentMethod || 'bKash/Nagad'} · Sender: {selectedOrder.deliveryChargeSenderPhone || '—'} · TrxID: {selectedOrder.deliveryChargeTransactionId || '—'}
                    </p>
                  </div>
                  {selectedOrder.deliveryChargeStatus !== 'Approved' && (
                    <div className="flex items-center gap-2 no-print">
                      <button
                        type="button"
                        disabled={approvingId === selectedOrder.id}
                        onClick={() => void handleDeliveryChargeDecision(selectedOrder.id, selectedOrder.orderNumber, 'Approved')}
                        className="px-3 py-1.5 rounded-lg bg-[#254B38] text-white font-semibold hover:bg-[#1C3A2B] disabled:opacity-60"
                      >
                        Approve Delivery Charge
                      </button>
                      <button
                        type="button"
                        disabled={approvingId === selectedOrder.id}
                        onClick={() => void handleDeliveryChargeDecision(selectedOrder.id, selectedOrder.orderNumber, 'Rejected')}
                        className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 font-semibold hover:bg-red-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="divide-y divide-[#EFE8D8] text-xs">
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="py-2.5 flex justify-between">
                  <span className="text-[#292929]">{item.productName} ({item.weightLabel}) × {toBnDigits(item.quantity)}</span>
                  <span className="font-semibold text-[#292929]">{formatBDT(item.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-[#EFE8D8] space-y-1.5 text-xs">
              <div className="flex justify-between text-[#555555]">
                <span>উপমোট</span>
                <span>{formatBDT(selectedOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#555555]">
                <span>ডেলিভারি চার্জ ({selectedOrder.deliveryZoneName})</span>
                <span>{selectedOrder.shippingFee === 0 ? 'ফ্রি' : formatBDT(selectedOrder.shippingFee)}</span>
              </div>
              {(selectedOrder.couponDiscount > 0 || selectedOrder.loyaltyDiscount > 0) && (
                <div className="flex justify-between text-[#254B38]">
                  <span>ছাড়</span>
                  <span>-{formatBDT(selectedOrder.couponDiscount + selectedOrder.loyaltyDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1.5 border-t border-[#EFE8D8] text-[#292929]">
                <span>সর্বমোট বিল</span>
                <span className="text-[#254B38]">{formatBDT(selectedOrder.grandTotal)}</span>
              </div>
            </div>
            {selectedOrder.refundRequest?.requested && selectedOrder.refundRequest.status === 'Pending' && (
              <div className="rounded-xl bg-[#F7F2E8] p-3.5 text-xs space-y-2 border border-[#E5DEC9]">
                <p className="font-semibold text-[#7A593E]">রিফান্ডের অনুরোধ: {selectedOrder.refundRequest.reason}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.put(`/admin/orders/${selectedOrder.id}/refund`, { status: 'Approved' });
                      await onRefresh();
                      setSelectedOrder(null);
                      notify('রিফান্ড অনুরোধ অনুমোদিত হয়েছে।');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#254B38] text-white font-semibold"
                  >
                    রিফান্ড অনুমোদন করুন
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.put(`/admin/orders/${selectedOrder.id}/refund`, { status: 'Rejected' });
                      await onRefresh();
                      setSelectedOrder(null);
                      notify('রিফান্ড অনুরোধ বাতিল করা হয়েছে।');
                    }}
                    className="px-3.5 py-1.5 rounded-lg border border-red-300 text-red-700 font-semibold"
                  >
                    প্রত্যাখ্যান করুন
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface InventoryItemRow {
  productId: string;
  productName: string;
  categoryName: string;
  variantId: string;
  weightLabel: string;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  isLowStock: boolean;
}

export function AdminInventoryModule({
  products,
  inventory,
  batches,
  onRefresh,
}: {
  products: Product[];
  inventory: InventoryItemRow[];
  batches: ProductBatch[];
  onRefresh: () => Promise<void>;
}) {
  const { notify } = useStore();
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [selectedVariantId, setSelectedVariantId] = useState(products[0]?.variants[0]?.id || '');
  const [batchNumber, setBatchNumber] = useState('');
  const [productionDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState('2027-12-01');
  const [batchQty, setBatchQty] = useState(20);

  const activeProd = products.find((p) => p.id === selectedProductId) || products[0];

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/batches', {
        productId: selectedProductId || activeProd?.id,
        variantId: selectedVariantId || activeProd?.variants[0]?.id,
        batchNumber,
        productionDate,
        expiryDate,
        quantity: batchQty,
      });
      setBatchNumber('');
      await onRefresh();
      notify('নতুন ব্যাচ রেকর্ড ও স্টক হালনাগাদ হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-8">
      <h2 className="font-display text-2xl font-bold text-[#292929]">
        স্টক ও মেয়াদোত্তীর্ণ ব্যাচ ব্যবস্থাপনা
      </h2>

      <form onSubmit={handleAddBatch} className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#292929]">নতুন প্রস্তুতকৃত ব্যাচ স্টকে যোগ করুন</h3>
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs">
          <select
            value={selectedProductId}
            onChange={(e) => {
              const p = products.find((item) => item.id === e.target.value);
              setSelectedProductId(e.target.value);
              setSelectedVariantId(p?.variants[0]?.id || '');
            }}
            className="sm:col-span-2 rounded-xl border border-[#D8D0C0] px-3 py-2 bg-white"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={selectedVariantId}
            onChange={(e) => setSelectedVariantId(e.target.value)}
            className="rounded-xl border border-[#D8D0C0] px-3 py-2 bg-white"
          >
            {activeProd?.variants.map((v) => (
              <option key={v.id} value={v.id}>{v.weightLabel}</option>
            ))}
          </select>
          <input
            required
            value={batchNumber}
            onChange={(e) => setBatchNumber(e.target.value.toUpperCase())}
            placeholder="ব্যাচ নং (B-2612)"
            className="rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
          />
          <input
            type="date"
            required
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            className="rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              required
              value={batchQty}
              onChange={(e) => setBatchQty(Number(e.target.value))}
              className="w-20 rounded-xl border border-[#D8D0C0] bg-white px-3 py-2"
            />
            <button type="submit" className="flex-1 rounded-xl bg-[#254B38] text-white font-semibold px-3 hover:bg-[#1C3A2B]">
              যোগ করুন
            </button>
          </div>
        </div>
      </form>

      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F2E8] border-b border-[#E5DEC9] text-[#555555]">
            <tr>
              <th className="py-3 px-4 font-semibold">কোড (SKU)</th>
              <th className="py-3 px-4 font-semibold">পণ্য ও ওজন</th>
              <th className="py-3 px-4 text-right font-semibold">বর্তমান স্টক</th>
              <th className="py-3 px-4 text-right font-semibold">দ্রুত পরিবর্তন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {inventory.map((row) => (
              <tr key={row.variantId} className="hover:bg-[#F7F2E8]/40">
                <td className="py-2.5 px-4 text-[#666666]">{row.sku}</td>
                <td className="py-2.5 px-4 font-semibold text-[#292929]">
                  {row.productName} ({row.weightLabel})
                  {row.isLowStock && <span className="ml-2 px-2 py-0.5 rounded bg-red-50 text-red-700 font-semibold text-[11px]">কম স্টক</span>}
                </td>
                <td className="py-2.5 px-4 text-right font-semibold text-[#292929]">{toBnDigits(row.stock)} টি</td>
                <td className="py-2.5 px-4 text-right space-x-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.post('/admin/inventory/adjust', {
                        productId: row.productId,
                        variantId: row.variantId,
                        type: 'stock_in',
                        quantity: 5,
                        reason: 'দ্রুত স্টক যোগ +৫',
                      });
                      await onRefresh();
                      notify('স্টকে +৫ টি যোগ করা হয়েছে।');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[#254B38] text-[#254B38] font-semibold hover:bg-[#F7F2E8]"
                  >
                    +৫
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.post('/admin/inventory/adjust', {
                        productId: row.productId,
                        variantId: row.variantId,
                        type: 'stock_out',
                        quantity: 1,
                        reason: 'হিসাব সমন্বয় -১',
                      });
                      await onRefresh();
                      notify('স্টক থেকে ১টি কমানো হয়েছে।');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[#D8D0C0] text-[#555555] hover:bg-[#F7F2E8]"
                  >
                    -১
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFEFA] overflow-x-auto">
        <div className="px-4 py-3 bg-[#F7F2E8] border-b border-[#E5DEC9] text-xs font-semibold text-[#292929]">
          সক্রিয় ব্যাচের তালিকা
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#EFE8D8] text-[#555555]">
            <tr>
              <th className="py-2.5 px-4 font-semibold">ব্যাচ নম্বর</th>
              <th className="py-2.5 px-4 font-semibold">পণ্য</th>
              <th className="py-2.5 px-4 font-semibold">প্রস্তুতির তারিখ</th>
              <th className="py-2.5 px-4 font-semibold">মেয়াদ শেষ</th>
              <th className="py-2.5 px-4 text-right font-semibold">অবশিষ্ট</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8]">
            {batches.map((b) => (
              <tr key={b.id}>
                <td className="py-2.5 px-4 font-semibold text-[#254B38]">{b.batchNumber}</td>
                <td className="py-2.5 px-4 text-[#292929]">{b.productName} ({b.variantLabel})</td>
                <td className="py-2.5 px-4 text-[#555555]">{formatDate(b.productionDate)}</td>
                <td className="py-2.5 px-4 text-[#555555]">{formatDate(b.expiryDate)}</td>
                <td className="py-2.5 px-4 text-right font-semibold text-[#292929]">
                  {toBnDigits(b.remainingQuantity)} / {toBnDigits(b.initialQuantity)}
                </td>
              </tr>
            ))}
            {batches.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#666666]">
                  এখনো কোনো ব্যাচ যোগ করা হয়নি।
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
