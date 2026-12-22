import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, CheckCircle2, Clock, Copy, CreditCard, MapPin, Printer, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  api,
  extractErrorMessage,
  formatBDT,
  formatDate,
  getDeliveryChargeLabel,
  PAYMENT_METHOD_BN,
  PAYMENT_STATUS_BN,
  toBnDigits,
} from '../lib/api';
import { BANGLADESH_DIVISIONS } from '../lib/bdGeo';
import type { DeliveryChargeStatus, Order, PaymentMethod } from '../types';

export function CheckoutPage() {
  const { user, cart, cartSubtotal, settings, clearCart, refreshUser, notify } = useStore();
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('ঢাকা'); // Division (বিভাগ)
  const [district, setDistrict] = useState('ঢাকা'); // District (জেলা)
  const [postalCode, setPostalCode] = useState('1205');

  const [deliveryZoneId, setDeliveryZoneId] = useState(
    settings?.deliveryZones?.[0]?.id || 'zone-dhaka'
  );
  const [specialPackaging, setSpecialPackaging] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [couponCode, setCouponCode] = useState(searchParams.get('coupon') || '');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [paymentSenderPhone, setPaymentSenderPhone] = useState('');
  const [paymentTransactionId, setPaymentTransactionId] = useState('');
  const [deliveryChargeMethod, setDeliveryChargeMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [deliveryChargeSenderPhone, setDeliveryChargeSenderPhone] = useState('');
  const [deliveryChargeTransactionId, setDeliveryChargeTransactionId] = useState('');
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const divisionObj =
    BANGLADESH_DIVISIONS.find((d) => d.name === city) || BANGLADESH_DIVISIONS[0];

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone);
      const defAddr = user.addresses.find((a) => a.isDefault) || user.addresses[0];
      if (defAddr && !street) {
        setStreet(defAddr.street);
        setArea(defAddr.area);
        setCity(defAddr.city);
        setDistrict(defAddr.district);
        setPostalCode(defAddr.postalCode);
      }
    }
  }, [street, user]);

  useEffect(() => {
    if (settings?.deliveryZones?.length && !settings.deliveryZones.some((z) => z.id === deliveryZoneId)) {
      setDeliveryZoneId(settings.deliveryZones[0].id);
    }
  }, [deliveryZoneId, settings]);

  useEffect(() => {
    if (!couponCode.trim() || cart.length === 0) {
      setCouponDiscount(0);
      return;
    }
    api
      .post('/coupons/validate', {
        code: couponCode.trim(),
        items: cart.map((c) => ({ productId: c.productId, variantId: c.variantId, quantity: c.quantity })),
      })
      .then(({ data }) => setCouponDiscount(data.discount || 0))
      .catch(() => setCouponDiscount(0));
  }, [cart, couponCode]);

  const paymentFlags = settings?.paymentMethodsEnabled || {
    COD: true,
    bKash: false,
    Nagad: false,
    SSLCommerz: false,
  };

  const enabledPaymentList: PaymentMethod[] = [
    ...(paymentFlags.COD ? (['COD'] as const) : []),
    ...(paymentFlags.bKash ? (['bKash'] as const) : []),
    ...(paymentFlags.Nagad ? (['Nagad'] as const) : []),
    ...(paymentFlags.SSLCommerz ? (['SSLCommerz'] as const) : []),
  ];

  useEffect(() => {
    if (enabledPaymentList.length > 0 && !enabledPaymentList.includes(paymentMethod)) {
      setPaymentMethod(enabledPaymentList[0]);
    }
  }, [enabledPaymentList.join(','), paymentMethod]);

  const selectedZone =
    settings?.deliveryZones?.find((z) => z.id === deliveryZoneId) ||
    settings?.deliveryZones?.[0] || {
      id: 'zone-dhaka',
      name: 'ঢাকার মধ্যে',
      description: 'ঢাকা শহরের ভেতরে হোম ডেলিভারি',
      fee: 80,
      estimatedDays: '১–২ দিন',
    };

  const freeThreshold = settings?.freeShippingThreshold ?? 2000;
  const maxLoyaltyRedeem = user
    ? Math.min(user.loyaltyPoints, Math.floor((cartSubtotal - couponDiscount) * 0.2))
    : 0;
  const loyaltyDiscount = useLoyaltyPoints ? maxLoyaltyRedeem : 0;
  const discountedSubtotal = Math.max(0, cartSubtotal - couponDiscount - loyaltyDiscount);
  const shippingFee = discountedSubtotal >= freeThreshold ? 0 : selectedZone.fee;
  const estimatedGrandTotal = discountedSubtotal + shippingFee;

  const autoSelectZone = (divName: string, distName: string) => {
    if (!settings?.deliveryZones?.length) return;
    if (divName === 'ঢাকা' && distName === 'ঢাকা') {
      const dhaka = settings.deliveryZones.find((z) => z.id === 'zone-dhaka') || settings.deliveryZones[0];
      if (dhaka) setDeliveryZoneId(dhaka.id);
    } else {
      const outside = settings.deliveryZones.find((z) => z.id === 'zone-outside') || settings.deliveryZones[1] || settings.deliveryZones[0];
      if (outside) setDeliveryZoneId(outside.id);
    }
  };

  const handleDivisionChange = (nextDivision: string) => {
    setCity(nextDivision);
    const found = BANGLADESH_DIVISIONS.find((d) => d.name === nextDivision);
    const nextDistrict = found && found.districts.length > 0 ? found.districts[0] : nextDivision;
    if (found && found.districts.length > 0) {
      setDistrict(nextDistrict);
    }
    autoSelectZone(nextDivision, nextDistrict);
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    autoSelectZone(city, nextDistrict);
  };

  const deliveryPaymentNumber =
    settings?.deliveryPaymentNumber || settings?.bkashNumber || settings?.nagadNumber || '01967620092';

  const mobileWalletNumber =
    paymentMethod === 'bKash'
      ? settings?.bkashNumber || deliveryPaymentNumber
      : paymentMethod === 'Nagad'
      ? settings?.nagadNumber || deliveryPaymentNumber
      : deliveryPaymentNumber;

  // Real-time delivery charge status sync on the order confirmation screen (SSE + fallback poll)
  useEffect(() => {
    if (step !== 4 || !confirmedOrder) return;
    if (confirmedOrder.deliveryChargeStatus !== 'Pending' && confirmedOrder.deliveryChargeStatus !== 'Rejected') {
      return;
    }

    const orderNum = confirmedOrder.orderNumber;
    const applyUpdate = (patch: {
      deliveryChargeStatus?: DeliveryChargeStatus;
      deliveryChargeApprovedAt?: string;
      orderStatus?: Order['orderStatus'];
      paymentStatus?: Order['paymentStatus'];
      updatedAt?: string;
    }) => {
      setConfirmedOrder((prev) => {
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
          applyUpdate(JSON.parse(evt.data));
        } catch {
          // ignore malformed event
        }
      };
    } catch {
      // EventSource unavailable, rely on polling
    }

    const poll = setInterval(() => {
      api
        .get(`/orders/track/${encodeURIComponent(orderNum)}`)
        .then(({ data }) => {
          if (data?.order) applyUpdate(data.order);
        })
        .catch(() => {
          // ignore transient error
        });
    }, 5000);

    return () => {
      clearInterval(poll);
      es?.close();
    };
  }, [confirmedOrder?.orderNumber, confirmedOrder?.deliveryChargeStatus, step]);

  const handleCopyNumber = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNumber(true);
      notify(`নম্বর কপি হয়েছে: ${num}`);
      setTimeout(() => setCopiedNumber(false), 2000);
    } catch {
      notify(`নম্বর: ${num}`);
    }
  };

  const handleApplyCouponManual = async () => {
    if (!couponCode.trim()) return;
    try {
      const { data } = await api.post('/coupons/validate', {
        code: couponCode.trim(),
        items: cart.map((c) => ({ productId: c.productId, variantId: c.variantId, quantity: c.quantity })),
      });
      setCouponDiscount(data.discount || 0);
      notify(data.message);
    } catch (err) {
      setCouponDiscount(0);
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handlePlaceOrder = async () => {
    if (paymentMethod === 'COD' && shippingFee > 0) {
      if (!deliveryChargeSenderPhone.trim() || deliveryChargeTransactionId.trim().length < 4) {
        notify(
          'For Cash on Delivery, please pay the delivery charge in advance and submit your sender bKash/Nagad number and TrxID.',
          'error'
        );
        return;
      }
    }
    if (paymentMethod === 'bKash' || paymentMethod === 'Nagad') {
      if (!paymentSenderPhone.trim() || paymentTransactionId.trim().length < 4) {
        notify(
          `${paymentMethod === 'bKash' ? 'বিকাশ' : 'নগদ'} পেমেন্ট নিশ্চিত করতে আপনার মোবাইল নম্বর ও ট্রানজেকশন আইডি (TrxID) লিখুন।`,
          'error'
        );
        return;
      }
    }
    setPlacingOrder(true);
    try {
      const { data } = await api.post('/orders', {
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress: { street, area: area || district, city, district, postalCode },
        deliveryZoneId: selectedZone.id,
        specialPackaging,
        giftMessage,
        couponCode: couponDiscount > 0 ? couponCode.trim() : '',
        useLoyaltyPoints,
        paymentMethod,
        paymentSenderPhone:
          paymentMethod === 'bKash' || paymentMethod === 'Nagad' ? paymentSenderPhone.trim() : undefined,
        paymentTransactionId:
          paymentMethod === 'bKash' || paymentMethod === 'Nagad' ? paymentTransactionId.trim().toUpperCase() : undefined,
        deliveryChargePaymentMethod:
          paymentMethod === 'COD' && shippingFee > 0 ? deliveryChargeMethod : undefined,
        deliveryChargeSenderPhone:
          paymentMethod === 'COD' && shippingFee > 0 ? deliveryChargeSenderPhone.trim() : undefined,
        deliveryChargeTransactionId:
          paymentMethod === 'COD' && shippingFee > 0 ? deliveryChargeTransactionId.trim().toUpperCase() : undefined,
        items: cart.map((c) => ({
          productId: c.productId,
          variantId: c.variantId,
          quantity: c.quantity,
        })),
      });
      setConfirmedOrder(data.order);
      clearCart();
      if (user) void refreshUser();
      setStep(4);
      notify(`অর্ডার ${data.order.orderNumber} সফলভাবে নিশ্চিত হয়েছে!`);
    } catch (err) {
      notify(extractErrorMessage(err, 'অর্ডারটি সম্পন্ন করা যায়নি।'), 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  if (step === 4 && confirmedOrder) {
    return (
      <main className="max-w-[900px] mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-2xl border border-[#E6DFD1] bg-[#FFFEFA] p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DFD1]">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-8 h-8 text-[#254B38] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-[#795548]">অর্ডার সফলভাবে গৃহীত হয়েছে</p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#292929]">
                  অর্ডার নম্বর: {confirmedOrder.orderNumber}
                </h1>
                <p className="text-xs text-[#57544D] mt-1">
                  তারিখ: {formatDate(confirmedOrder.createdAt)} · পেমেন্ট:{' '}
                  {PAYMENT_METHOD_BN[confirmedOrder.paymentMethod]} (
                  {PAYMENT_STATUS_BN[confirmedOrder.paymentStatus]})
                </p>
                {(confirmedOrder.paymentSenderPhone || confirmedOrder.paymentTransactionId) && (
                  <p className="text-xs text-[#254B38] mt-0.5 font-mono-num">
                    প্রেরক নম্বর: {confirmedOrder.paymentSenderPhone || '—'} · TrxID: {confirmedOrder.paymentTransactionId || '—'}
                  </p>
                )}
                {confirmedOrder.deliveryChargeStatus && confirmedOrder.deliveryChargeStatus !== 'Not Required' && (
                  <div className="mt-2.5 inline-flex flex-wrap items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold bg-white border-[#E6DFD1]">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md ${
                        confirmedOrder.deliveryChargeStatus === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {confirmedOrder.deliveryChargeStatus === 'Approved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {getDeliveryChargeLabel(confirmedOrder.deliveryChargeStatus)}
                    </span>
                    <span className="font-mono-num text-[#57544D] font-normal">
                      Advance delivery charge {formatBDT(confirmedOrder.deliveryChargeAmount ?? confirmedOrder.shippingFee)} · {confirmedOrder.deliveryChargePaymentMethod || 'bKash/Nagad'} · TrxID: <strong className="text-[#292929]">{confirmedOrder.deliveryChargeTransactionId || '—'}</strong>
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#D8D0C0] hover:border-[#254B38]"
              >
                <Printer className="w-3.5 h-3.5" />
                ইনভয়েস প্রিন্ট করুন
              </button>
              <Link
                to={`/track-order?order=${confirmedOrder.orderNumber}`}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C]"
              >
                অর্ডার ট্র্যাক করুন
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <h2 className="font-semibold text-[#292929] mb-1.5">ক্রেতা ও ডেলিভারি ঠিকানা</h2>
              <p className="font-medium text-[#292929]">{confirmedOrder.customerName}</p>
              <p className="text-[#57544D]">{confirmedOrder.customerPhone} · {confirmedOrder.customerEmail}</p>
              <p className="text-[#57544D] mt-1">
                {confirmedOrder.shippingAddress.street}, {confirmedOrder.shippingAddress.area},{' '}
                {confirmedOrder.shippingAddress.district}, {confirmedOrder.shippingAddress.city} -{' '}
                {confirmedOrder.shippingAddress.postalCode}
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-[#292929] mb-1.5">ডেলিভারি ও প্যাকেজিং</h2>
              <p className="text-[#57544D]">এলাকা: {confirmedOrder.deliveryZoneName}</p>
              <p className="text-[#57544D]">
                বিশেষ উপহার প্যাকেজিং: {confirmedOrder.specialPackaging ? 'হ্যাঁ (রিবন ও নোট কার্ডসহ)' : 'সাধারণ সুরক্ষিত বক্স'}
              </p>
              {confirmedOrder.giftMessage && (
                <p className="text-[#254B38] mt-1">গিফট নোট: “{confirmedOrder.giftMessage}”</p>
              )}
            </div>
          </div>

          <div className="border-t border-[#E6DFD1] pt-4">
            <h2 className="text-xs font-semibold text-[#292929] mb-3">অর্ডারকৃত পণ্য</h2>
            <div className="divide-y divide-[#EFEAE0]">
              {confirmedOrder.items.map((item, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#292929]">
                      {item.productName} ({item.weightLabel})
                    </p>
                    <p className="text-[#6B665D] font-mono-num">
                      {toBnDigits(item.quantity)} × {formatBDT(item.unitPrice)} · কোড: {item.sku}
                    </p>
                  </div>
                  <span className="font-mono-num font-semibold text-[#292929]">
                    {formatBDT(item.lineTotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E6DFD1] pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-[#57544D]">
              <span>উপমোট</span>
              <span className="font-mono-num">{formatBDT(confirmedOrder.subtotal)}</span>
            </div>
            {confirmedOrder.couponDiscount > 0 && (
              <div className="flex justify-between text-[#254B38]">
                <span>কুপন ছাড় ({confirmedOrder.couponCode})</span>
                <span className="font-mono-num">-{formatBDT(confirmedOrder.couponDiscount)}</span>
              </div>
            )}
            {confirmedOrder.loyaltyDiscount > 0 && (
              <div className="flex justify-between text-[#254B38]">
                <span>লয়্যালটি পয়েন্ট ছাড়</span>
                <span className="font-mono-num">-{formatBDT(confirmedOrder.loyaltyDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#57544D]">
              <span>ডেলিভারি চার্জ</span>
              <span className="font-mono-num">
                {confirmedOrder.shippingFee === 0 ? 'ফ্রি' : formatBDT(confirmedOrder.shippingFee)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#292929] pt-2 border-t border-[#E6DFD1]">
              <span>
                সর্বমোট {confirmedOrder.paymentMethod === 'COD' ? '(ডেলিভারির সময় পরিশোধযোগ্য)' : ''}
              </span>
              <span className="font-mono-num text-[#254B38]">{formatBDT(confirmedOrder.grandTotal)}</span>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-[#292929]">চেকআউট করার মতো কোনো পণ্য নেই</h1>
        <p className="mt-2 text-sm text-[#57544D]">অনুগ্রহ করে আগে কার্টে কিছু ঘরোয়া খাবার যোগ করুন।</p>
        <Link
          to="/shop"
          className="inline-block mt-5 px-6 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white"
        >
          আমাদের পণ্য দেখুন
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-[1220px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DFD1]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#292929]">অর্ডার সম্পন্ন করুন</h1>
          <p className="text-xs text-[#57544D] mt-1">
            সারা বাংলাদেশে ক্যাশ অন ডেলিভারি · নিরাপদ প্যাকেজিং ও সার্ভার-যাচাইকৃত স্টক
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          {[
            { num: 1, label: '১. ঠিকানা' },
            { num: 2, label: '২. ডেলিভারি' },
            { num: 3, label: '৩. পেমেন্ট' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step) setStep(s.num as 1 | 2 | 3);
              }}
              className={`px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                step === s.num
                  ? 'bg-[#254B38] text-[#FFFEFA] border-[#254B38]'
                  : step > s.num
                  ? 'bg-[#DCE6D5] text-[#254B38] border-[#C2D4B8]'
                  : 'bg-[#FFFEFA] text-[#8E887D] border-[#E6DFD1]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {step === 1 && (
            <section className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-5">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#254B38]" />
                <h2 className="font-display text-xl font-bold text-[#292929]">
                  ক্রেতার তথ্য ও ডেলিভারি ঠিকানা
                </h2>
              </div>

              {user && user.addresses.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#57544D] mb-2">সংরক্ষিত ঠিকানা থেকে বেছে নিন</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {user.addresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(addr.recipientName);
                          setCustomerPhone(addr.phone);
                          setStreet(addr.street);
                          setArea(addr.area);
                          setCity(addr.city);
                          setDistrict(addr.district);
                          setPostalCode(addr.postalCode);
                          autoSelectZone(addr.city, addr.district);
                        }}
                        className="text-left p-3 rounded-lg border border-[#E6DFD1] bg-[#F7F2E8] hover:border-[#254B38] text-xs"
                      >
                        <p className="font-semibold text-[#292929]">{addr.label} · {addr.recipientName}</p>
                        <p className="text-[#57544D] truncate mt-0.5">{addr.street}, {addr.district}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">পূর্ণ নাম *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="যেমন: নুসরাত জাহান"
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">মোবাইল নম্বর *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">ইমেইল ঠিকানা *</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">বিভাগ *</label>
                  <select
                    value={city}
                    onChange={(e) => handleDivisionChange(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-sm"
                  >
                    {BANGLADESH_DIVISIONS.map((div) => (
                      <option key={div.name} value={div.name}>
                        {div.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">জেলা *</label>
                  <select
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-sm"
                  >
                    {divisionObj.districts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">বাসা / রোড / ফ্ল্যাট নম্বর *</label>
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="বাড়ি ১৪, রোড ৫, ব্লক সি"
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">এলাকা / থানা</label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="যেমন: বনানী / মিরপুর / খুলশী"
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3B3934] mb-1">পোস্ট কোড</label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!customerName.trim() || !customerPhone.trim() || !customerEmail.trim() || !street.trim()) {
                      notify('অনুগ্রহ করে নাম, মোবাইল, ইমেইল ও বিস্তারিত ঠিকানা লিখুন।', 'error');
                      return;
                    }
                    setStep(2);
                  }}
                  className="px-6 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C]"
                >
                  ডেলিভারি পদ্ধতিতে যান
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#254B38]" />
                <h2 className="font-display text-xl font-bold text-[#292929]">
                  ডেলিভারি এলাকা ও প্যাকেজিং
                </h2>
              </div>

              <div className="space-y-3">
                {(settings?.deliveryZones || [selectedZone]).map((zone) => (
                  <label
                    key={zone.id}
                    className={`flex items-start justify-between gap-4 p-4 rounded-xl border cursor-pointer transition-colors ${
                      deliveryZoneId === zone.id
                        ? 'border-[#254B38] bg-[#F7F2E8]'
                        : 'border-[#E6DFD1] hover:border-[#C9BEA8]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="deliveryZone"
                        checked={deliveryZoneId === zone.id}
                        onChange={() => setDeliveryZoneId(zone.id)}
                        className="mt-1 accent-[#254B38]"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#292929]">{zone.name}</p>
                        <p className="text-xs text-[#57544D]">{zone.description}</p>
                        <p className="text-[11px] text-[#795548] mt-0.5">সম্ভাব্য ডেলিভারি সময়: {zone.estimatedDays}</p>
                      </div>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-[#254B38] shrink-0">
                      {discountedSubtotal >= freeThreshold ? 'ফ্রি' : formatBDT(zone.fee)}
                    </span>
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t border-[#EFEAE0] space-y-3">
                <label className="flex items-center gap-2.5 text-xs font-medium text-[#292929] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={specialPackaging}
                    onChange={(e) => setSpecialPackaging(e.target.checked)}
                    className="accent-[#254B38]"
                  />
                  প্রিয়জনের জন্য উপহারের বিশেষ রিবন ও শুভেচ্ছা কার্ড যুক্ত করুন
                </label>

                {specialPackaging && (
                  <textarea
                    rows={2}
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    placeholder="কার্ডে লেখার জন্য আপনার শুভেচ্ছা বার্তাটি এখানে লিখুন..."
                    className="w-full rounded-lg border border-[#D8D0C0] px-3 py-2 text-xs"
                  />
                )}
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-[#D8D0C0]"
                >
                  পিছনে যান
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 text-xs font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C]"
                >
                  পেমেন্ট ধাপে যান
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="rounded-xl border border-[#E6DFD1] bg-[#FFFEFA] p-6 space-y-5">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#254B38]" />
                <h2 className="font-display text-xl font-bold text-[#292929]">
                  পেমেন্ট পদ্ধতি নির্বাচন করুন
                </h2>
              </div>

              {/* Prominent Payment Information Box (bKash / Nagad Number in Red) */}
              <div className="rounded-xl border-2 border-red-300 bg-red-50/70 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">
                    Payment Information
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-red-600 tracking-wide">
                      {deliveryPaymentNumber}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-white border border-red-200 text-xs sm:text-sm font-bold text-[#292929]">
                      bKash / Nagad
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyNumber(deliveryPaymentNumber)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-600 hover:text-white transition-colors"
                >
                  {copiedNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedNumber ? 'কপি হয়েছে' : 'Copy Number'}
                </button>
              </div>

              <div className="space-y-3">
                {paymentFlags.COD && (
                  <div
                    className={`rounded-xl border transition-colors ${
                      paymentMethod === 'COD'
                        ? 'border-[#254B38] bg-[#F7F2E8]'
                        : 'border-[#E6DFD1] hover:border-[#C9BEA8]'
                    }`}
                  >
                    <label className="flex items-start gap-3 p-4 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'COD'}
                        onChange={() => setPaymentMethod('COD')}
                        className="mt-1 accent-[#254B38]"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#292929]">
                          ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা পরিশোধ)
                        </p>
                        <p className="text-xs text-[#57544D] mt-0.5">
                          পণ্য হাতে বুঝে পাওয়ার পর ডেলিভারি প্রতিনিধিকে পণ্যের মূল্য {formatBDT(discountedSubtotal)} পরিশোধ করুন।
                        </p>
                      </div>
                    </label>

                    {paymentMethod === 'COD' && shippingFee > 0 && (
                      <div className="px-4 pb-4 pt-3 border-t border-[#E6DFD1] space-y-3.5 text-xs">
                        <div className="rounded-lg border border-red-200 bg-[#FFFEFA] p-3 flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-red-600">
                              For Cash on Delivery, please pay the delivery charge in advance.
                            </p>
                            <p className="text-[#4F4B43]">
                              Pay only the delivery charge{' '}
                              <strong className="font-mono-num text-red-600">{formatBDT(shippingFee)}</strong>{' '}
                              via <strong>bKash / Nagad</strong> to{' '}
                              <strong className="font-mono-num text-red-600">{deliveryPaymentNumber}</strong>{' '}
                              and submit your payment confirmation below.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block font-semibold text-[#3B3934] mb-1">Payment Method *</label>
                            <select
                              value={deliveryChargeMethod}
                              onChange={(e) => setDeliveryChargeMethod(e.target.value as 'bKash' | 'Nagad')}
                              className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-xs font-medium"
                            >
                              <option value="bKash">bKash</option>
                              <option value="Nagad">Nagad</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-semibold text-[#3B3934] mb-1">
                              Your {deliveryChargeMethod} Number *
                            </label>
                            <input
                              type="tel"
                              required
                              value={deliveryChargeSenderPhone}
                              onChange={(e) => setDeliveryChargeSenderPhone(e.target.value)}
                              placeholder="01XXXXXXXXX"
                              className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-[#3B3934] mb-1">Transaction ID (TrxID) *</label>
                            <input
                              type="text"
                              required
                              value={deliveryChargeTransactionId}
                              onChange={(e) => setDeliveryChargeTransactionId(e.target.value.toUpperCase())}
                              placeholder="e.g. 9A7B6C5D4E"
                              className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num uppercase"
                            />
                          </div>
                        </div>

                        <p className="text-[11px] text-[#57544D] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          <span>
                            After submission, status starts as <strong className="text-red-700">Delivery Pending</strong> and automatically updates to <strong className="text-emerald-700">Delivery Successful</strong> once approved by admin.
                          </span>
                        </p>
                      </div>
                    )}

                    {paymentMethod === 'COD' && shippingFee === 0 && (
                      <div className="px-4 pb-4 pt-2 border-t border-[#E6DFD1] text-xs text-emerald-700 font-medium">
                        Free delivery applies to this order — no advance delivery charge required.
                      </div>
                    )}
                  </div>
                )}

                {paymentFlags.bKash && (
                  <div
                    className={`rounded-xl border transition-colors ${
                      paymentMethod === 'bKash'
                        ? 'border-[#254B38] bg-[#F7F2E8]'
                        : 'border-[#E6DFD1] hover:border-[#C9BEA8]'
                    }`}
                  >
                    <label className="flex items-start gap-3 p-4 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'bKash'}
                        onChange={() => setPaymentMethod('bKash')}
                        className="mt-1 accent-[#254B38]"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#292929]">বিকাশ (bKash)</p>
                        <p className="text-xs text-[#57544D] mt-0.5">
                          নিচের নম্বরে Send Money করে আপনার নম্বর ও TrxID দিন।
                        </p>
                      </div>
                    </label>

                    {paymentMethod === 'bKash' && (
                      <div className="px-4 pb-4 pt-1 border-t border-[#E6DFD1] space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FFFEFA] border border-[#E6DFD1] p-3">
                          <div>
                            <p className="text-[#57544D]">বিকাশ নম্বর (Send Money)</p>
                            <p className="font-mono-num text-base font-bold text-[#254B38]">{mobileWalletNumber}</p>
                            <p className="text-[#57544D] mt-0.5">পাঠানোর পরিমাণ: <strong className="font-mono-num text-[#292929]">{formatBDT(estimatedGrandTotal)}</strong></p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyNumber(mobileWalletNumber)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#254B38] text-[#254B38] font-semibold hover:bg-[#254B38] hover:text-white transition-colors"
                          >
                            {copiedNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedNumber ? 'কপি হয়েছে' : 'নম্বর কপি করুন'}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-[#3B3934] mb-1">আপনার বিকাশ নম্বর *</label>
                            <input
                              type="tel"
                              value={paymentSenderPhone}
                              onChange={(e) => setPaymentSenderPhone(e.target.value)}
                              placeholder="01XXXXXXXXX"
                              className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-[#3B3934] mb-1">ট্রানজেকশন আইডি (TrxID) *</label>
                            <input
                              type="text"
                              value={paymentTransactionId}
                              onChange={(e) => setPaymentTransactionId(e.target.value.toUpperCase())}
                              placeholder="যেমন: 9A7B6C5D4E"
                              className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num uppercase"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {paymentFlags.Nagad && (
                  <div
                    className={`rounded-xl border transition-colors ${
                      paymentMethod === 'Nagad'
                        ? 'border-[#254B38] bg-[#F7F2E8]'
                        : 'border-[#E6DFD1] hover:border-[#C9BEA8]'
                    }`}
                  >
                    <label className="flex items-start gap-3 p-4 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'Nagad'}
                        onChange={() => setPaymentMethod('Nagad')}
                        className="mt-1 accent-[#254B38]"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#292929]">নগদ (Nagad)</p>
                        <p className="text-xs text-[#57544D] mt-0.5">
                          নিচের নম্বরে Send Money করে আপনার নম্বর ও TrxID দিন।
                        </p>
                      </div>
                    </label>

                    {paymentMethod === 'Nagad' && (
                      <div className="px-4 pb-4 pt-1 border-t border-[#E6DFD1] space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FFFEFA] border border-[#E6DFD1] p-3">
                          <div>
                            <p className="text-[#57544D]">নগদ নম্বর (Send Money)</p>
                            <p className="font-mono-num text-base font-bold text-[#254B38]">{mobileWalletNumber}</p>
                            <p className="text-[#57544D] mt-0.5">পাঠানোর পরিমাণ: <strong className="font-mono-num text-[#292929]">{formatBDT(estimatedGrandTotal)}</strong></p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyNumber(mobileWalletNumber)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#254B38] text-[#254B38] font-semibold hover:bg-[#254B38] hover:text-white transition-colors"
                          >
                            {copiedNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedNumber ? 'কপি হয়েছে' : 'নম্বর কপি করুন'}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-[#3B3934] mb-1">আপনার নগদ নম্বর *</label>
                            <input
                              type="tel"
                              value={paymentSenderPhone}
                              onChange={(e) => setPaymentSenderPhone(e.target.value)}
                              placeholder="01XXXXXXXXX"
                              className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-[#3B3934] mb-1">ট্রানজেকশন আইডি (TrxID) *</label>
                            <input
                              type="text"
                              value={paymentTransactionId}
                              onChange={(e) => setPaymentTransactionId(e.target.value.toUpperCase())}
                              placeholder="যেমন: 7X9Y5Z3W"
                              className="w-full rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 font-mono-num uppercase"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {paymentFlags.SSLCommerz && (
                  <label
                    className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                      paymentMethod === 'SSLCommerz'
                        ? 'border-[#254B38] bg-[#F7F2E8]'
                        : 'border-[#E6DFD1] hover:border-[#C9BEA8]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'SSLCommerz'}
                      onChange={() => setPaymentMethod('SSLCommerz')}
                      className="mt-1 accent-[#254B38]"
                    />
                    <div>
                      <p className="text-sm font-bold text-[#292929]">SSLCommerz / ভিসা / মাস্টারকার্ড</p>
                      <p className="text-xs text-[#6B665D] mt-0.5">সার্ভারে মার্চেন্ট গেটওয়ে সক্রিয় থাকলে সরাসরি ব্যবহারযোগ্য</p>
                    </div>
                  </label>
                )}
              </div>

              {paymentMethod === 'COD' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>For Cash on Delivery, please pay the delivery charge in advance.</span>
                </div>
              )}

              <div className="flex items-start gap-2 rounded-lg bg-[#F7F2E8] p-3.5 text-xs text-[#4F4B43]">
                <ShieldCheck className="w-4 h-4 text-[#254B38] shrink-0 mt-0.5" />
                <span>
                  অর্ডার নিশ্চিত হওয়ার আগে আমাদের সার্ভারে প্রতিটি পণ্যের দাম, ডিসকাউন্ট ও স্টক নিরাপদভাবে যাচাই করা হয়।
                </span>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-[#D8D0C0]"
                >
                  পিছনে যান
                </button>
                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={handlePlaceOrder}
                  className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#254B38] text-white hover:bg-[#1D3C2C] disabled:opacity-60"
                >
                  {placingOrder ? 'অর্ডার সম্পন্ন হচ্ছে...' : `অর্ডার নিশ্চিত করুন (${formatBDT(estimatedGrandTotal)})`}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right Summary */}
        <aside className="lg:col-span-5 rounded-xl border border-[#E6DFD1] bg-[#F7F2E8] p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#292929]">
            অর্ডারের বিবরণ ({toBnDigits(cart.reduce((s, i) => s + i.quantity, 0))}টি পণ্য)
          </h2>

          <div className="divide-y divide-[#E6DFD1] max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={`${item.productId}-${item.variantId}`} className="py-2.5 flex justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#292929]">{item.productName}</p>
                  <p className="text-[#6B665D]">
                    {item.weightLabel} × {toBnDigits(item.quantity)}
                  </p>
                </div>
                <span className="font-mono-num font-semibold text-[#292929]">
                  {formatBDT(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t border-[#E6DFD1]">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="কুপন কোড (WELCOME10)"
              className="flex-1 min-w-0 rounded-lg border border-[#D8D0C0] bg-white px-3 py-2 text-xs font-mono-num uppercase"
            />
            <button
              type="button"
              onClick={handleApplyCouponManual}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#254B38] text-[#254B38] hover:bg-[#254B38] hover:text-white"
            >
              প্রয়োগ করুন
            </button>
          </div>

          {user && user.loyaltyPoints > 0 && (
            <label className="flex items-center justify-between text-xs bg-[#FFFEFA] p-3 rounded-lg border border-[#E6DFD1] cursor-pointer">
              <span>
                লয়্যালটি পয়েন্ট ব্যবহার করুন ({toBnDigits(maxLoyaltyRedeem)} পয়েন্ট = {formatBDT(maxLoyaltyRedeem)} ছাড়)
              </span>
              <input
                type="checkbox"
                checked={useLoyaltyPoints}
                onChange={(e) => setUseLoyaltyPoints(e.target.checked)}
                className="accent-[#254B38]"
              />
            </label>
          )}

          <div className="space-y-2 text-sm border-t border-[#E6DFD1] pt-4">
            <div className="flex justify-between text-[#57544D]">
              <span>উপমোট</span>
              <span className="font-mono-num">{formatBDT(cartSubtotal)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-[#254B38]">
                <span>কুপন ছাড়</span>
                <span className="font-mono-num">-{formatBDT(couponDiscount)}</span>
              </div>
            )}
            {loyaltyDiscount > 0 && (
              <div className="flex justify-between text-[#254B38]">
                <span>লয়্যালটি ছাড়</span>
                <span className="font-mono-num">-{formatBDT(loyaltyDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#57544D]">
              <span>ডেলিভারি ({selectedZone.name})</span>
              <span className="font-mono-num">
                {shippingFee === 0 ? 'ফ্রি' : formatBDT(shippingFee)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#292929] pt-3 border-t border-[#E6DFD1]">
              <span>সর্বমোট</span>
              <span className="font-mono-num text-[#254B38]">{formatBDT(estimatedGrandTotal)}</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
