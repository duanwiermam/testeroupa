import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { Address, PaymentMethod, ShippingOption } from '../types/ecommerce.ts';
import { formatBRL, formatCep } from '../utils/format.ts';

interface CartAndCheckoutProps {
  mode: 'favoritos' | 'carrinho' | 'checkout';
  onNavigate: (path: string) => void;
}

const PAYMENT_OPTIONS: Array<{ method: PaymentMethod; subtitle: string }> = [
  { method: 'PIX', subtitle: 'Aprovação instantânea via Mercado Pago / QR Code' },
  { method: 'Cartão de Crédito', subtitle: 'Parcelamento em até 6x via gateway seguro' },
  { method: 'Cartão de Débito', subtitle: 'Quando suportado pelo banco emissor no gateway' },
  { method: 'Mercado Pago', subtitle: 'Checkout Pro com saldo ou cartões salvos' },
  { method: 'Apple Pay', subtitle: 'Disponível em dispositivos Apple compatíveis' },
  { method: 'Google Pay', subtitle: 'Carteira digital Google quando habilitada' },
  { method: 'PayPal', subtitle: 'Checkout internacional e proteção ao comprador' },
];

export function CartAndCheckoutPage({ mode, onNavigate }: CartAndCheckoutProps) {
  const {
    user,
    userProfile,
    products,
    favorites,
    cart,
    updateCartQty,
    removeFromCart,
    clearCart,
    appliedCoupon,
    couponError,
    applyCouponCode,
    removeCoupon,
    createOrder,
    loginWithGoogle,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [cepInput, setCepInput] = useState('');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shippingMessage, setShippingMessage] = useState<string | null>(null);
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [selectedShipping, setSelectedShipping] = useState<ShippingOption | null>(null);

  // Checkout state (6 steps)
  const [checkoutStep, setCheckoutStep] = useState<number>(1);
  const [customerName, setCustomerName] = useState(userProfile?.displayName || user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(userProfile?.email || user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [address, setAddress] = useState<Address>({
    id: 'addr-checkout',
    label: 'Entrega Principal',
    cep: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<{
    orderNumber: string;
    configured: boolean;
    message: string;
    checkoutUrl?: string;
  } | null>(null);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName);
      setCustomerEmail((prev) => prev || userProfile.email);
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      if (userProfile.addresses?.[0] && !address.cep) {
        setAddress(userProfile.addresses[0]);
        setCepInput(userProfile.addresses[0].cep);
      }
    } else if (user) {
      setCustomerName((prev) => prev || user.displayName || '');
      setCustomerEmail((prev) => prev || user.email || '');
    }
  }, [userProfile, user, address.cep]);

  const subtotal = cart.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
  const discountTotal = appliedCoupon
    ? appliedCoupon.discountType === 'percent'
      ? (subtotal * appliedCoupon.discountValue) / 100
      : Math.min(subtotal, appliedCoupon.discountValue)
    : 0;
  const shippingCost = selectedShipping ? selectedShipping.price : 0;
  const total = Math.max(0, Number((subtotal - discountTotal + shippingCost).toFixed(2)));

  const handleQuoteShipping = async (cepOverride?: string) => {
    const rawCep = (cepOverride || cepInput || address.cep).replace(/\D/g, '');
    if (rawCep.length !== 8) {
      setShippingError('Informe um CEP válido com 8 dígitos.');
      return;
    }
    if (cart.length === 0) {
      setShippingError('Adicione peças à sacola antes de calcular o frete.');
      return;
    }

    setShippingLoading(true);
    setShippingError(null);
    setShippingMessage(null);
    try {
      const res = await fetch('/api/shipping/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cep: rawCep,
          items: cart.map((item) => ({
            weightGrams: item.weightGrams || 400,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            dimensionsCm: item.dimensionsCm,
          })),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        address?: {
          cep: string;
          logradouro: string;
          bairro: string;
          localidade: string;
          uf: string;
        };
        options?: ShippingOption[];
      };

      if (!res.ok) {
        throw new Error(data.error || 'Erro ao consultar CEP.');
      }

      if (data.address) {
        setAddress((prev) => ({
          ...prev,
          cep: formatCep(rawCep),
          street: data.address?.logradouro || prev.street,
          neighborhood: data.address?.bairro || prev.neighborhood,
          city: data.address?.localidade || prev.city,
          state: data.address?.uf || prev.state,
        }));
      }

      const opts = data.options || [];
      setShippingOptions(opts);
      if (opts[0]) setSelectedShipping(opts[0]);
      if (data.message) setShippingMessage(data.message);
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : 'Falha na cotação.');
    } finally {
      setShippingLoading(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!user) {
      showToast('Faça login para concluir o pedido.');
      return;
    }
    if (!selectedShipping) {
      showToast('Selecione uma modalidade de entrega antes de confirmar.');
      return;
    }

    setSubmittingOrder(true);
    try {
      const orderNumber = `OST-${Date.now().toString().slice(-6)}`;
      const created = await createOrder({
        orderNumber,
        userId: user.uid,
        customerName,
        customerEmail,
        shippingAddress: address,
        shippingMethod: selectedShipping,
        items: cart.map((i) => ({
          productId: i.productId,
          name: i.name,
          sku: i.sku,
          color: i.color,
          size: i.size,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          image: i.image,
        })),
        couponCode: appliedCoupon?.code || '',
        subtotal,
        discountTotal,
        shippingCost,
        total,
        paymentMethod,
        paymentStatus: 'pending',
        status: 'Aguardando pagamento',
        trackingCode: '',
        trackingEvents: [],
        statusHistory: [
          {
            status: 'Aguardando pagamento',
            date: new Date().toISOString(),
            note: `Pedido criado via ${paymentMethod}`,
          },
        ],
      });

      const payRes = await authFetch('/api/payments/create-session', {
        method: 'POST',
        body: JSON.stringify({
          orderId: created.id,
          orderNumber,
          paymentMethod,
          customerName,
          customerEmail,
          total,
          items: cart.map((i) => ({
            title: `${i.name} (${i.color} · ${i.size})`,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          })),
        }),
      });
      const payData = (await payRes.json()) as {
        configured?: boolean;
        message?: string;
        checkoutUrl?: string;
        error?: string;
      };

      await clearCart();
      setCheckoutResult({
        orderNumber,
        configured: Boolean(payData.configured),
        message:
          payData.message ||
          (payData.checkoutUrl
            ? 'Sessão de pagamento criada. Conclua o pagamento no ambiente seguro do gateway.'
            : 'Pedido salvo como Aguardando pagamento.'),
        checkoutUrl: payData.checkoutUrl,
      });
      setCheckoutStep(6);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao registrar pedido.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (mode === 'favoritos') {
    const favProducts = products.filter((p) => favorites.includes(p.id));
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="pb-6 border-b border-[#D8CEC0]">
          <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-1">Lista de Desejos</p>
          <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">Seus Favoritos</h1>
        </div>

        {favProducts.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-editorial text-2xl text-[#2C1E16]">Sua lista de favoritos está vazia</p>
            <p className="text-sm text-[#5A473C] mt-2 mb-6">
              Salve suas peças preferidas para acessá-las facilmente depois.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/produtos')}
              className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] cursor-pointer"
            >
              Descobrir Coleções
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 pt-8">
            {favProducts.map((p) => (
              <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'carrinho') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="pb-6 border-b border-[#D8CEC0] flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-1">Sacola Òsétúrá</p>
            <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">
              Carrinho de Compras
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/produtos')}
            className="text-xs underline underline-offset-4 text-[#5A473C] hover:text-[#2C1E16] cursor-pointer"
          >
            Continuar comprando
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-editorial text-2xl text-[#2C1E16]">Nenhuma peça no carrinho</p>
            <button
              type="button"
              onClick={() => onNavigate('/produtos')}
              className="mt-5 px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] cursor-pointer"
            >
              Ver Produtos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
            <div className="lg:col-span-8 space-y-4">
              {cart.map((item) => (
                <div
                  key={item.sku}
                  className="flex flex-col sm:flex-row gap-5 border border-[#D8CEC0] bg-[#EFE9DE]/30 p-5"
                >
                  <div className="w-24 h-28 bg-[#EFE9DE] shrink-0 overflow-hidden border border-[#D8CEC0]">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div className="flex justify-between gap-4">
                      <div>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/produto/${item.slug}`)}
                          className="font-semibold text-base text-[#2C1E16] hover:text-[#A9553B] text-left cursor-pointer"
                        >
                          {item.name}
                        </button>
                        <p className="text-xs text-[#5A473C] mt-1">
                          Cor: {item.color} · Tamanho: {item.size} · SKU {item.sku}
                        </p>
                        <p className="text-xs text-[#5D6B53] mt-0.5 font-mono tabular-nums">
                          Estoque disponível: {item.maxStock} un.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.sku)}
                        className="text-[#5A473C] hover:text-[#A9553B] self-start cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D8CEC0] bg-[#FAF7F2]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.sku, item.quantity - 1)}
                          className="p-2 hover:bg-[#EFE9DE] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-4 text-xs font-mono tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => updateCartQty(item.sku, item.quantity + 1)}
                          className="p-2 hover:bg-[#EFE9DE] disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-base font-mono tabular-nums font-semibold text-[#2C1E16]">
                        {formatBRL(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <aside className="lg:col-span-4 space-y-6 border border-[#D8CEC0] bg-[#EFE9DE]/45 p-6 h-fit">
              <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">Resumo</h2>

              {/* Cupom */}
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#5A473C] mb-2">
                  Cupom Promocional
                </label>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between border border-[#5D6B53] bg-[#FAF7F2] px-3 py-2 text-xs">
                    <span className="font-mono font-semibold text-[#5D6B53]">
                      {appliedCoupon.code} aplicado
                    </span>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-[#A9553B] underline cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Ex: OSETURA10"
                      className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => applyCouponCode(couponInput)}
                      className="px-4 py-2 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer"
                    >
                      Aplicar
                    </button>
                  </div>
                )}
                {couponError && <p className="text-xs text-[#A9553B] mt-1">{couponError}</p>}
              </div>

              {/* Frete */}
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#5A473C] mb-2">
                  Calcular Frete por CEP
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cepInput}
                    onChange={(e) => setCepInput(formatCep(e.target.value))}
                    placeholder="00000-000"
                    className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={shippingLoading}
                    onClick={() => void handleQuoteShipping()}
                    className="px-4 py-2 border border-[#2C1E16] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
                  >
                    {shippingLoading ? '...' : 'Calcular'}
                  </button>
                </div>
                {shippingError && <p className="text-xs text-[#A9553B] mt-1">{shippingError}</p>}
                {shippingMessage && (
                  <p className="text-xs text-[#5A473C] mt-2 leading-relaxed">{shippingMessage}</p>
                )}
                {shippingOptions.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {shippingOptions.map((opt) => (
                      <label
                        key={opt.id}
                        className="flex items-start justify-between gap-2 border border-[#D8CEC0] bg-[#FAF7F2] p-2.5 text-xs cursor-pointer"
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="radio"
                            name="cart-shipping"
                            checked={selectedShipping?.id === opt.id}
                            onChange={() => setSelectedShipping(opt)}
                            className="mt-0.5 accent-[#A9553B]"
                          />
                          <div>
                            <p className="font-medium text-[#2C1E16]">{opt.service}</p>
                            <p className="text-[#5A473C]">
                              {opt.carrier}
                              {opt.estimatedDays ? ` · ${opt.estimatedDays} dias úteis` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-semibold">
                          {opt.price === 0 ? 'Grátis' : formatBRL(opt.price)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-4 border-t border-[#D8CEC0] text-sm">
                <div className="flex justify-between text-[#5A473C]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatBRL(subtotal)}</span>
                </div>
                {discountTotal > 0 && (
                  <div className="flex justify-between text-[#5D6B53]">
                    <span>Desconto</span>
                    <span className="font-mono tabular-nums">-{formatBRL(discountTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5A473C]">
                  <span>Frete</span>
                  <span className="font-mono tabular-nums">
                    {selectedShipping ? (shippingCost === 0 ? 'Grátis' : formatBRL(shippingCost)) : 'A calcular'}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-base text-[#2C1E16] pt-2 border-t border-[#D8CEC0]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatBRL(total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('/checkout')}
                className="w-full py-3.5 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium hover:bg-[#8E442D] transition-colors cursor-pointer"
              >
                Avançar para Checkout
              </button>
            </aside>
          </div>
        )}
      </div>
    );
  }

  // CHECKOUT DE 6 ETAPAS
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#D8CEC0] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-1">
            Checkout Seguro
          </p>
          <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">
            Finalização da Compra
          </h1>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#5D6B53]">
          <Lock className="w-3.5 h-3.5" />
          <span>Ambiente criptografado · LGPD</span>
        </div>
      </div>

      {/* Indicador das 6 Etapas */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 py-5 border-b border-[#D8CEC0] text-xs">
        {[
          '1. Identificação',
          '2. Endereço',
          '3. Frete',
          '4. Resumo',
          '5. Pagamento',
          '6. Confirmação',
        ].map((label, idx) => {
          const stepNum = idx + 1;
          const active = checkoutStep === stepNum;
          const done = checkoutStep > stepNum;
          return (
            <button
              key={label}
              type="button"
              disabled={stepNum === 6 && !checkoutResult}
              onClick={() => {
                if (stepNum < 6) setCheckoutStep(stepNum);
              }}
              className={`py-2 px-2 text-left border transition-colors cursor-pointer truncate ${
                active
                  ? 'border-[#2C1E16] bg-[#2C1E16] text-[#FAF7F2] font-medium'
                  : done
                  ? 'border-[#5D6B53] bg-[#FAF7F2] text-[#5D6B53]'
                  : 'border-[#D8CEC0] text-[#5A473C]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {cart.length === 0 && !checkoutResult ? (
        <div className="py-16 text-center">
          <p className="font-editorial text-2xl">Sua sacola está vazia.</p>
          <button
            type="button"
            onClick={() => onNavigate('/produtos')}
            className="mt-4 px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs cursor-pointer"
          >
            Voltar às compras
          </button>
        </div>
      ) : (
        <div className="pt-8">
          {/* Etapa 1: Identificação */}
          {checkoutStep === 1 && (
            <div className="max-w-xl border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-4">
              <h2 className="font-editorial text-2xl font-semibold">1. Identificação do Cliente</h2>
              {!user ? (
                <div className="space-y-4">
                  <p className="text-sm text-[#5A473C]">
                    Entre com sua conta Google para associar o pedido com segurança e acompanhar a
                    entrega.
                  </p>
                  <button
                    type="button"
                    onClick={() => void loginWithGoogle()}
                    className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#A9553B] cursor-pointer"
                  >
                    Entrar com Google
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs text-[#5A473C] mb-1">Nome completo</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5A473C] mb-1">E-mail</label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5A473C] mb-1">WhatsApp / Telefone</label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="(79) 99999-9999"
                      className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!customerName.trim() || !customerEmail.trim()}
                    onClick={() => setCheckoutStep(2)}
                    className="px-6 py-3 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium cursor-pointer disabled:opacity-50"
                  >
                    Continuar para Endereço
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Etapa 2: Endereço de Entrega */}
          {checkoutStep === 2 && (
            <div className="max-w-2xl border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-4">
              <h2 className="font-editorial text-2xl font-semibold">2. Endereço de Entrega</h2>
              {userProfile && userProfile.addresses?.length > 0 && (
                <div className="space-y-2 pb-4 border-b border-[#D8CEC0]">
                  <p className="text-xs uppercase tracking-wider text-[#5A473C]">Endereços salvos</p>
                  {userProfile.addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setAddress(addr);
                        setCepInput(addr.cep);
                      }}
                      className="w-full text-left border border-[#D8CEC0] bg-[#FAF7F2] p-3 text-xs hover:border-[#A9553B] cursor-pointer"
                    >
                      <strong>{addr.label}</strong> — {addr.street}, {addr.number} · {addr.city}/{addr.state} ({addr.cep})
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">CEP</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={address.cep}
                      onChange={(e) => {
                        const formatted = formatCep(e.target.value);
                        setAddress((a) => ({ ...a, cep: formatted }));
                        setCepInput(formatted);
                      }}
                      placeholder="49000-000"
                      className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => void handleQuoteShipping(address.cep)}
                      className="px-3 py-2 border border-[#2C1E16] text-xs cursor-pointer"
                    >
                      Buscar CEP
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">Rua / Avenida</label>
                  <input
                    type="text"
                    value={address.street}
                    onChange={(e) => setAddress((a) => ({ ...a, street: e.target.value }))}
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">Número</label>
                  <input
                    type="text"
                    value={address.number}
                    onChange={(e) => setAddress((a) => ({ ...a, number: e.target.value }))}
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">Complemento</label>
                  <input
                    type="text"
                    value={address.complement || ''}
                    onChange={(e) => setAddress((a) => ({ ...a, complement: e.target.value }))}
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">Bairro</label>
                  <input
                    type="text"
                    value={address.neighborhood}
                    onChange={(e) => setAddress((a) => ({ ...a, neighborhood: e.target.value }))}
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">Cidade / UF</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={address.city}
                      onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))}
                      placeholder="Cidade"
                      className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      maxLength={2}
                      value={address.state}
                      onChange={(e) => setAddress((a) => ({ ...a, state: e.target.value.toUpperCase() }))}
                      placeholder="UF"
                      className="w-16 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm uppercase"
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutStep(1)}
                  className="px-5 py-3 border border-[#D8CEC0] text-xs cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={!address.cep || !address.street || !address.number || !address.city}
                  onClick={async () => {
                    await handleQuoteShipping(address.cep);
                    setCheckoutStep(3);
                  }}
                  className="px-6 py-3 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  Calcular Frete e Continuar
                </button>
              </div>
            </div>
          )}

          {/* Etapa 3: Seleção de Frete */}
          {checkoutStep === 3 && (
            <div className="max-w-2xl border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#2C1E16]" />
                <h2 className="font-editorial text-2xl font-semibold">3. Seleção de Entrega</h2>
              </div>
              {shippingMessage && (
                <p className="text-xs text-[#5A473C] border border-[#D8CEC0] bg-[#FAF7F2] p-3">
                  {shippingMessage}
                </p>
              )}
              <div className="space-y-2.5">
                {shippingOptions.map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-start justify-between gap-3 border border-[#D8CEC0] bg-[#FAF7F2] p-4 text-sm cursor-pointer"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="checkout-shipping"
                        checked={selectedShipping?.id === opt.id}
                        onChange={() => setSelectedShipping(opt)}
                        className="mt-1 accent-[#A9553B]"
                      />
                      <div>
                        <p className="font-medium text-[#2C1E16]">{opt.service}</p>
                        <p className="text-xs text-[#5A473C]">
                          {opt.carrier}
                          {opt.estimatedDays ? ` · Prazo estimado: ${opt.estimatedDays} dias úteis` : ''}
                        </p>
                        {opt.note && <p className="text-xs text-[#5A473C] mt-1">{opt.note}</p>}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-semibold">
                      {opt.price === 0 ? 'Grátis' : formatBRL(opt.price)}
                    </span>
                  </label>
                ))}
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutStep(2)}
                  className="px-5 py-3 border border-[#D8CEC0] text-xs cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={!selectedShipping}
                  onClick={() => setCheckoutStep(4)}
                  className="px-6 py-3 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  Revisar Pedido
                </button>
              </div>
            </div>
          )}

          {/* Etapa 4: Resumo */}
          {checkoutStep === 4 && (
            <div className="max-w-2xl border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold">4. Resumo do Pedido</h2>
              <div className="divide-y divide-[#D8CEC0]">
                {cart.map((item) => (
                  <div key={item.sku} className="py-3 flex justify-between text-sm">
                    <div>
                      <p className="font-medium text-[#2C1E16]">
                        {item.quantity}× {item.name}
                      </p>
                      <p className="text-xs text-[#5A473C]">
                        {item.color} · Tam. {item.size}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums">
                      {formatBRL(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="border-t border-[#D8CEC0] pt-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-[#5A473C]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatBRL(subtotal)}</span>
                </div>
                {discountTotal > 0 && (
                  <div className="flex justify-between text-[#5D6B53]">
                    <span>Cupom ({appliedCoupon?.code})</span>
                    <span className="font-mono tabular-nums">-{formatBRL(discountTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5A473C]">
                  <span>Entrega ({selectedShipping?.service})</span>
                  <span className="font-mono tabular-nums">
                    {shippingCost === 0 ? 'Grátis' : formatBRL(shippingCost)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-base pt-2 border-t border-[#D8CEC0]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatBRL(total)}</span>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setCheckoutStep(3)}
                  className="px-5 py-3 border border-[#D8CEC0] text-xs cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutStep(5)}
                  className="px-6 py-3 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium cursor-pointer"
                >
                  Escolher Pagamento
                </button>
              </div>
            </div>
          )}

          {/* Etapa 5: Seleção de Pagamento (sem boleto) */}
          {checkoutStep === 5 && (
            <div className="max-w-2xl border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl font-semibold">5. Forma de Pagamento</h2>
                <span className="inline-flex items-center gap-1 text-xs text-[#5D6B53]">
                  <ShieldCheck className="w-4 h-4" /> Tokenização no Gateway
                </span>
              </div>
              <p className="text-xs text-[#5A473C]">
                A Òsétúrá não armazena dados completos de cartão. O pagamento é processado com
                segurança via Mercado Pago ou PayPal (não disponibilizamos boleto bancário).
              </p>

              <div className="space-y-2.5">
                {PAYMENT_OPTIONS.map((opt) => (
                  <label
                    key={opt.method}
                    className="flex items-start gap-3 border border-[#D8CEC0] bg-[#FAF7F2] p-4 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="payment-method"
                      checked={paymentMethod === opt.method}
                      onChange={() => setPaymentMethod(opt.method)}
                      className="mt-1 accent-[#A9553B]"
                    />
                    <div>
                      <p className="text-sm font-medium text-[#2C1E16]">{opt.method}</p>
                      <p className="text-xs text-[#5A473C]">{opt.subtitle}</p>
                    </div>
                  </label>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutStep(4)}
                  className="px-5 py-3 border border-[#D8CEC0] text-xs cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={submittingOrder}
                  onClick={() => void handleConfirmOrder()}
                  className="px-6 py-3.5 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium hover:bg-[#8E442D] cursor-pointer disabled:opacity-60"
                >
                  {submittingOrder ? 'Registrando pedido...' : `Confirmar Pedido (${formatBRL(total)})`}
                </button>
              </div>
            </div>
          )}

          {/* Etapa 6: Confirmação real (sem simulação falsa de pagamento aprovado) */}
          {checkoutStep === 6 && checkoutResult && (
            <div className="max-w-2xl border border-[#D8CEC0] bg-[#EFE9DE]/45 p-8 space-y-5">
              <div className="flex items-center gap-3">
                {checkoutResult.configured ? (
                  <CheckCircle2 className="w-7 h-7 text-[#5D6B53]" />
                ) : (
                  <AlertCircle className="w-7 h-7 text-[#A9553B]" />
                )}
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#5A473C]">
                    Pedido {checkoutResult.orderNumber}
                  </p>
                  <h2 className="font-editorial text-3xl font-semibold text-[#2C1E16]">
                    Aguardando Pagamento
                  </h2>
                </div>
              </div>
              <p className="text-sm text-[#5A473C] leading-relaxed">{checkoutResult.message}</p>
              {checkoutResult.checkoutUrl && (
                <a
                  href={checkoutResult.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block px-6 py-3.5 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium hover:bg-[#8E442D]"
                >
                  Prosseguir para Pagamento Seguro
                </a>
              )}
              <div className="pt-4 border-t border-[#D8CEC0] flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/meus-pedidos')}
                  className="px-5 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer"
                >
                  Acompanhar em Meus Pedidos
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/produtos')}
                  className="px-5 py-3 border border-[#2C1E16] text-xs font-medium cursor-pointer"
                >
                  Voltar à Loja
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
