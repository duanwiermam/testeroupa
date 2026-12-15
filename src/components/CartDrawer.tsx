import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatBRL } from '../utils/format.ts';

interface CartDrawerProps {
  onNavigate: (path: string) => void;
}

export function CartDrawer({ onNavigate }: CartDrawerProps) {
  const { cart, cartOpen, setCartOpen, updateCartQty, removeFromCart, appliedCoupon } = useStore();

  if (!cartOpen) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discount = appliedCoupon
    ? appliedCoupon.discountType === 'percent'
      ? (subtotal * appliedCoupon.discountValue) / 100
      : Math.min(subtotal, appliedCoupon.discountValue)
    : 0;
  const total = Math.max(0, subtotal - discount);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#2C1E16]/45"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative z-10 w-full max-w-md bg-[#FAF7F2] h-full border-l border-[#D8CEC0] flex flex-col">
        <div className="px-6 py-5 border-b border-[#D8CEC0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#2C1E16]" />
            <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">Sua Sacola</h2>
          </div>
          <button
            type="button"
            aria-label="Fechar sacola"
            onClick={() => setCartOpen(false)}
            className="p-2 text-[#5A473C] hover:text-[#2C1E16] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-editorial text-xl text-[#2C1E16] mb-2">Sua sacola está vazia</p>
              <p className="text-sm text-[#5A473C] mb-6">
                Explore nossas coleções de alfaiataria, linho e arquivo vintage.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  onNavigate('/produtos');
                }}
                className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#A9553B] transition-colors cursor-pointer"
              >
                Explorar Catálogo
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.sku} className="flex gap-4 pb-5 border-b border-[#D8CEC0]/70">
                <div className="w-20 h-24 bg-[#EFE9DE] shrink-0 overflow-hidden border border-[#D8CEC0]">
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#2C1E16] truncate">{item.name}</h3>
                    <button
                      type="button"
                      aria-label="Remover item"
                      onClick={() => removeFromCart(item.sku)}
                      className="text-[#5A473C] hover:text-[#A9553B] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#5A473C] mt-0.5">
                    {item.color} · Tam. {item.size}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D8CEC0]">
                      <button
                        type="button"
                        aria-label="Diminuir quantidade"
                        onClick={() => updateCartQty(item.sku, item.quantity - 1)}
                        className="p-1.5 text-[#2C1E16] hover:bg-[#EFE9DE] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Aumentar quantidade"
                        onClick={() => updateCartQty(item.sku, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="p-1.5 text-[#2C1E16] hover:bg-[#EFE9DE] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-medium text-[#2C1E16]">
                      {formatBRL(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-[#D8CEC0] bg-[#EFE9DE]/50 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5A473C]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatBRL(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#5D6B53]">
                  <span>Cupom ({appliedCoupon?.code})</span>
                  <span className="font-mono tabular-nums">-{formatBRL(discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-[#2C1E16] pt-2 border-t border-[#D8CEC0]">
                <span>Total estimado</span>
                <span className="font-mono tabular-nums">{formatBRL(total)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  onNavigate('/carrinho');
                }}
                className="py-3 border border-[#2C1E16] text-[#2C1E16] text-xs font-medium hover:bg-[#EFE9DE] transition-colors cursor-pointer"
              >
                Ver Carrinho
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  onNavigate('/checkout');
                }}
                className="py-3 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium hover:bg-[#8E442D] transition-colors cursor-pointer"
              >
                Finalizar Compra
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
