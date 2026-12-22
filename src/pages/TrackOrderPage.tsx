import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Package, Printer, RefreshCw, Search, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  api,
  extractErrorMessage,
  formatBDT,
  formatDate,
  getDeliveryChargeLabel,
  ORDER_STATUS_BN,
  PAYMENT_METHOD_BN,
  PAYMENT_STATUS_BN,
} from '../lib/api';
import type { DeliveryChargeStatus, Order, OrderStatus } from '../types';

const PROGRESS_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export function TrackOrderPage() {
  const { id } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const { user, settings, addToCart, confirmAction, notify } = useStore();

  const [orderInput, setOrderInput] = useState(searchParams.get('order') || '');
  const [phoneInput, setPhoneInput] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [verifiedFull, setVerifiedFull] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [showRefundBox, setShowRefundBox] = useState(false);
  const [dcMethod, setDcMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [dcSenderPhone, setDcSenderPhone] = useState('');
  const [dcTrxId, setDcTrxId] = useState('');
  const [submittingDc, setSubmittingDc] = useState(false);

  const loadByOrderNumber = useCallback(
    async (ordNo: string, phone?: string) => {
      if (!ordNo.trim()) return;
      setLoading(true);
      try {
        const query = phone?.trim() ? `?phone=${encodeURIComponent(phone.trim())}` : '';
        const { data } = await api.get(`/orders/track/${encodeURIComponent(ordNo.trim())}${query}`);
        setOrder(data.order);
        setVerifiedFull(Boolean(data.verifiedFull));
      } catch (err) {
        setOrder(null);
        notify(extractErrorMessage(err, 'অর্ডারটি খুঁজে পাওয়া যায়নি।'), 'error');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    if (id) {
      setLoading(true);
      api
        .get(`/orders/${id}`)
        .then(({ data }) => {
          setOrder(data.order);
          setVerifiedFull(true);
        })
        .catch((err) => notify(extractErrorMessage(err), 'error'))
        .finally(() => setLoading(false));
    } else if (searchParams.get('order')) {
      void loadByOrderNumber(searchParams.get('order')!);
    }
  }, [id, loadByOrderNumber, notify, searchParams]);

  // Real-time order delivery charge status sync (SSE + 5s fallback poll)
  useEffect(() => {
    if (!order?.orderNumber) return;
    if (order.deliveryChargeStatus !== 'Pending' && order.deliveryChargeStatus !== 'Rejected') {
      return;
    }

    const orderNum = order.orderNumber;
    const applyPatch = (patch: {
      deliveryChargeStatus?: DeliveryChargeStatus;
      deliveryChargeApprovedAt?: string;
      orderStatus?: OrderStatus;
      paymentStatus?: Order['paymentStatus'];
      updatedAt?: string;
    }) => {
      setOrder((prev) => {
        if (!prev || prev.orderNumber !== orderNum) return prev;
        if (
          prev.deliveryChargeStatus === patch.deliveryChargeStatus &&
          prev.orderStatus === patch.orderStatus &&
          prev.paymentStatus === patch.paymentStatus
        ) {
          return prev;
        }
        return {
          ...prev,
          deliveryChargeStatus: patch.deliveryChargeStatus ?? prev.deliveryChargeStatus,
          deliveryChargeApprovedAt: patch.deliveryChargeApprovedAt ?? prev.deliveryChargeApprovedAt,
          orderStatus: patch.orderStatus ?? prev.orderStatus,
          paymentStatus: patch.paymentStatus ?? prev.paymentStatus,
          updatedAt: patch.updatedAt ?? prev.updatedAt,
        };
      });
    };

    let es: EventSource | null = null;
    try {
      es = new EventSource(`/api/orders/stream/${encodeURIComponent(orderNum)}`);
      es.onmessage = (evt) => {
        try {
          applyPatch(JSON.parse(evt.data));
        } catch {
          // ignore
        }
      };
    } catch {
      // fallback polling handles updates
    }

    const poll = setInterval(() => {
      api
        .get(`/orders/track/${encodeURIComponent(orderNum)}`)
        .then(({ data }) => {
          if (data?.order) applyPatch(data.order);
        })
        .catch(() => {
          // ignore
        });
    }, 5000);

    return () => {
      clearInterval(poll);
      es?.close();
    };
  }, [order?.orderNumber, order?.deliveryChargeStatus]);

  const handleConfirmDeliveryCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSubmittingDc(true);
    try {
      const { data } = await api.post(`/orders/${encodeURIComponent(order.orderNumber)}/delivery-charge-confirm`, {
        paymentMethod: dcMethod,
        senderPhone: dcSenderPhone.trim(),
        transactionId: dcTrxId.trim().toUpperCase(),
        customerPhone: phoneInput.trim(),
      });
      setOrder(data.order);
      setDcSenderPhone('');
      setDcTrxId('');
      notify(data.message || 'Delivery charge payment confirmation submitted.');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    } finally {
      setSubmittingDc(false);
    }
  };

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadByOrderNumber(orderInput, phoneInput);
  };

  const handleCancelOrder = () => {
    if (!order) return;
    confirmAction({
      title: `অর্ডার ${order.orderNumber} বাতিল করতে চান?`,
      message: 'বাতিল করলে এই অর্ডারের পণ্যগুলো পুনরায় স্টকে যুক্ত হয়ে যাবে।',
      confirmLabel: 'হ্যাঁ, অর্ডার বাতিল করুন',
      danger: true,
      onConfirm: async () => {
        try {
          const { data } = await api.post(`/orders/${order.id}/cancel`, {
            reason: 'ক্রেতা কর্তৃক অর্ডার ট্র্যাকিং থেকে বাতিলকৃত',
          });
          setOrder(data.order);
          notify('অর্ডারটি সফলভাবে বাতিল করা হয়েছে।');
        } catch (err) {
          notify(extractErrorMessage(err), 'error');
        }
      },
    });
  };

  const handleRequestRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !refundReason.trim()) return;
    try {
      const { data } = await api.post(`/orders/${order.id}/refund`, { reason: refundReason.trim() });
      setOrder(data.order);
      setShowRefundBox(false);
      setRefundReason('');
      notify('আপনার রিটার্ন বা রিফান্ড আবেদন জমা দেওয়া হয়েছে।');
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleReorder = async () => {
    if (!order) return;
    try {
      const { data } = await api.get('/products?limit=50');
      const allProducts = data.products || [];
      let addedCount = 0;
      for (const item of order.items) {
        const prod = allProducts.find((p: { id: string }) => p.id === item.productId);
        const variant = prod?.variants.find((v: { id: string }) => v.id === item.variantId);
        if (prod && variant && variant.stock > 0) {
          addToCart(prod, variant, item.quantity, false);
          addedCount += 1;
        }
      }
      if (addedCount > 0) {
        notify(`${order.orderNumber} অর্ডারের পণ্যগুলো কার্টে যুক্ত হয়েছে।`);
      } else {
        notify('এই পণ্যগুলো বর্তমানে স্টকে নেই।', 'info');
      }
    } catch {
      notify('পুনরায় অর্ডার করা সম্ভব হচ্ছে না।', 'error');
    }
  };

  const currentStepIndex = order ? PROGRESS_STEPS.indexOf(order.orderStatus) : -1;

  return (
    <main className="max-w-[960px] mx-auto px-4 sm:px-6 py-10">
      {!id && (
        <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] p-6 mb-8 no-print">
          <h1 className="font-display text-3xl font-bold text-[#292929]">অর্ডার ট্র্যাক করুন</h1>
          <p className="mt-1 text-sm text-[#57544D]">
            আপনার অর্ডার নম্বর (যেমন: MS-261089) এবং পূর্ণাঙ্গ ইনভয়েস দেখতে মোবাইল নম্বর লিখুন।
          </p>
          <form onSubmit={handleTrackSubmit} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value.toUpperCase())}
              placeholder="অর্ডার নম্বর (যেমন: MS-261089)"
              className="sm:col-span-5 rounded-lg border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm font-mono-num uppercase"
            />
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="মোবাইল নম্বর (ঐচ্ছিক)"
              className="sm:col-span-4 rounded-lg border border-[#D8D0C0] bg-white px-3.5 py-2.5 text-sm font-mono-num"
            />
            <button
              type="submit"
              disabled={loading}
              className="sm:col-span-3 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C]"
            >
              <Search className="w-3.5 h-3.5" />
              {loading ? 'খোঁজা হচ্ছে...' : 'অবস্থান দেখুন'}
            </button>
          </form>
        </div>
      )}

      {order && (
        <div className="rounded-2xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DFD1]">
            <div>
              <p className="text-xs font-semibold text-[#795548]">
                অর্ডারের অবস্থা: {ORDER_STATUS_BN[order.orderStatus] || order.orderStatus}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#292929] font-mono-num">
                {order.orderNumber}
              </h2>
              <p className="text-xs text-[#57544D] mt-1">
                তারিখ: {formatDate(order.createdAt)} · {PAYMENT_METHOD_BN[order.paymentMethod]} (
                {PAYMENT_STATUS_BN[order.paymentStatus]})
              </p>
              {order.deliveryChargeStatus && order.deliveryChargeStatus !== 'Not Required' && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold border ${
                      order.deliveryChargeStatus === 'Approved'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    {order.deliveryChargeStatus === 'Approved' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {getDeliveryChargeLabel(order.deliveryChargeStatus)}
                  </span>
                  <span className="text-[#57544D] font-mono-num">
                    Advance delivery charge: {formatBDT(order.deliveryChargeAmount ?? order.shippingFee)}
                    {order.deliveryChargeTransactionId ? ` · TrxID: ${order.deliveryChargeTransactionId}` : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              {verifiedFull && (
                <>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#D8D0C0] hover:border-[#254B38]"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    ইনভয়েস
                  </button>
                  <button
                    type="button"
                    onClick={handleReorder}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#254B38] text-[#254B38] hover:bg-[#F7F2E8]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    আবার অর্ডার করুন
                  </button>
                </>
              )}
              {user && ['Pending', 'Confirmed'].includes(order.orderStatus) && (
                <button
                  type="button"
                  onClick={handleCancelOrder}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                >
                  অর্ডার বাতিল করুন
                </button>
              )}
              {user && order.orderStatus === 'Delivered' && order.refundRequest?.status === 'None' && (
                <button
                  type="button"
                  onClick={() => setShowRefundBox((v) => !v)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#D8D0C0] text-[#795548]"
                >
                  রিটার্ন / রিফান্ড আবেদন
                </button>
              )}
            </div>
          </div>

          {order.deliveryChargeStatus === 'Rejected' && (
            <form onSubmit={handleConfirmDeliveryCharge} className="rounded-xl border border-red-200 bg-red-50/70 p-4 space-y-3 text-xs no-print">
              <p className="font-bold text-red-700">
                Delivery Pending — Please resubmit your advance delivery charge payment confirmation ({formatBDT(order.deliveryChargeAmount ?? order.shippingFee)}) to{' '}
                <span className="font-mono-num">{settings?.deliveryPaymentNumber || settings?.bkashNumber || '01967620092'}</span> (bKash / Nagad).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <select
                  value={dcMethod}
                  onChange={(e) => setDcMethod(e.target.value as 'bKash' | 'Nagad')}
                  className="rounded-lg border border-[#D8D0C0] bg-white px-3 py-2"
                >
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                </select>
                <input
                  type="tel"
                  required
                  value={dcSenderPhone}
                  onChange={(e) => setDcSenderPhone(e.target.value)}
                  placeholder="Sender Number"
                  className="rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num"
                />
                <input
                  type="text"
                  required
                  value={dcTrxId}
                  onChange={(e) => setDcTrxId(e.target.value.toUpperCase())}
                  placeholder="TrxID"
                  className="rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num uppercase"
                />
                <button
                  type="submit"
                  disabled={submittingDc}
                  className="rounded-lg bg-[#254B38] text-white font-semibold px-4 py-2 hover:bg-[#1D3C2C] disabled:opacity-60"
                >
                  {submittingDc ? 'Submitting...' : 'Submit'}
                </button>
              </div>
            </form>
          )}

          {showRefundBox && (
            <form onSubmit={handleRequestRefund} className="rounded-xl bg-[#F7F2E8] p-4 space-y-3 no-print">
              <label className="block text-xs font-semibold text-[#292929]">
                রিটার্ন বা রিফান্ড আবেদনের কারণ লিখুন
              </label>
              <textarea
                required
                rows={2}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="পণ্য বা প্যাকেজিং সংক্রান্ত সমস্যার বিবরণ লিখুন..."
                className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-white"
              >
                আবেদন জমা দিন
              </button>
            </form>
          )}

          {currentStepIndex >= 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {PROGRESS_STEPS.map((st, idx) => {
                const done = idx <= currentStepIndex;
                return (
                  <div
                    key={st}
                    className={`p-2.5 rounded-lg border text-center ${
                      done
                        ? 'bg-[#254B38] text-[#FFFEFA] border-[#254B38]'
                        : 'bg-[#F7F2E8] text-[#8E887D] border-[#E6DFD1]'
                    }`}
                  >
                    {idx === 6 ? (
                      <CheckCircle2 className="w-4 h-4 mx-auto mb-1" />
                    ) : idx >= 4 ? (
                      <Truck className="w-4 h-4 mx-auto mb-1" />
                    ) : idx >= 2 ? (
                      <Package className="w-4 h-4 mx-auto mb-1" />
                    ) : (
                      <Clock className="w-4 h-4 mx-auto mb-1" />
                    )}
                    <p className="text-[11px] font-semibold leading-tight">{ORDER_STATUS_BN[st]}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold text-[#57544D] mb-3">অর্ডারের অগ্রগতি</h3>
            <div className="space-y-3">
              {[...order.timeline].reverse().map((ev, idx) => (
                <div key={idx} className="flex items-start justify-between gap-4 text-xs pb-3 border-b border-[#EFEAE0] last:border-b-0">
                  <div>
                    <p className="font-semibold text-[#292929]">{ORDER_STATUS_BN[ev.status] || ev.status}</p>
                    <p className="text-[#57544D] mt-0.5">{ev.note}</p>
                  </div>
                  <span className="font-mono-num text-[11px] text-[#6B665D] shrink-0">
                    {formatDate(ev.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {verifiedFull && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#E6DFD1] text-xs">
              <div>
                <h3 className="font-semibold text-[#57544D] mb-2">প্রাপকের ঠিকানা</h3>
                <p className="font-semibold text-[#292929]">{order.customerName}</p>
                <p className="text-[#57544D]">{order.customerPhone}</p>
                <p className="text-[#57544D] mt-1">
                  {order.shippingAddress.street}, {order.shippingAddress.area}, {order.shippingAddress.district}, {order.shippingAddress.city}
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-[#57544D] mb-2">বিলের বিবরণ</h3>
                <div className="flex justify-between">
                  <span>উপমোট</span>
                  <span className="font-mono-num">{formatBDT(order.subtotal)}</span>
                </div>
                {order.couponDiscount > 0 && (
                  <div className="flex justify-between text-[#254B38]">
                    <span>কুপন ছাড়</span>
                    <span className="font-mono-num">-{formatBDT(order.couponDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>ডেলিভারি ({order.deliveryZoneName})</span>
                  <span className="font-mono-num">{order.shippingFee === 0 ? 'ফ্রি' : formatBDT(order.shippingFee)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-[#292929] pt-2 border-t border-[#E6DFD1]">
                  <span>সর্বমোট</span>
                  <span className="font-mono-num text-[#254B38]">{formatBDT(order.grandTotal)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
