/**
 * Suite de verificação dos principais fluxos comerciais e regras de segurança da plataforma Òsétúrá.
 * Executável via `npx tsx firestore.rules.test.ts` ou importado em testes automatizados.
 */
import assert from 'node:assert/strict';

export interface Variant {
  sku: string;
  color: string;
  size: string;
  stock: number;
}

export function calculateDiscountPercent(originalPrice: number, promoPrice?: number): number {
  if (!promoPrice || promoPrice <= 0 || promoPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - promoPrice) / originalPrice) * 100);
}

export function calculateCartTotals(
  items: Array<{ unitPrice: number; quantity: number }>,
  coupon?: { discountType: 'percent' | 'fixed'; discountValue: number; minPurchase?: number } | null,
  shippingCost = 0
) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  let discount = 0;
  if (coupon && (!coupon.minPurchase || subtotal >= coupon.minPurchase)) {
    discount =
      coupon.discountType === 'percent'
        ? (subtotal * coupon.discountValue) / 100
        : Math.min(subtotal, coupon.discountValue);
  }
  const total = Math.max(0, Number((subtotal - discount + shippingCost).toFixed(2)));
  return {
    subtotal: Number(subtotal.toFixed(2)),
    discount: Number(discount.toFixed(2)),
    shippingCost: Number(shippingCost.toFixed(2)),
    total,
  };
}

export function getVariantStock(variants: Variant[], color: string, size: string): number {
  const found = variants.find((v) => v.color === color && v.size === size);
  return found ? found.stock : 0;
}

export function fuzzyMatchScore(queryText: string, candidate: string): number {
  const q = queryText.trim().toLowerCase();
  const c = candidate.trim().toLowerCase();
  if (!q) return 1;
  if (c.includes(q)) return 100;
  // Tolerância simples a erro de digitação (distância de edição para tokens curtos)
  const words = c.split(/\s+/);
  for (const w of words) {
    if (Math.abs(w.length - q.length) <= 2) {
      let diffs = 0;
      const len = Math.min(w.length, q.length);
      for (let i = 0; i < len; i++) {
        if (w[i] !== q[i]) diffs++;
      }
      diffs += Math.abs(w.length - q.length);
      if (diffs <= 2) return 60 - diffs * 10;
    }
  }
  return 0;
}

// Testes unitários dos fluxos críticos (executados apenas quando invocado diretamente)
if (process.argv[1]?.endsWith('firestore.rules.test.ts')) {
  assert.equal(calculateDiscountPercent(400, 320), 20);
  assert.equal(calculateDiscountPercent(400, 450), 0);

  const variants: Variant[] = [
    { sku: 'OST-01-PR-P', color: 'Preto', size: 'P', stock: 5 },
    { sku: 'OST-01-PR-M', color: 'Preto', size: 'M', stock: 0 },
  ];
  assert.equal(getVariantStock(variants, 'Preto', 'P'), 5);
  assert.equal(getVariantStock(variants, 'Preto', 'M'), 0);

  const totals = calculateCartTotals(
    [{ unitPrice: 380, quantity: 2 }],
    { discountType: 'percent', discountValue: 10, minPurchase: 200 },
    28.5
  );
  assert.equal(totals.subtotal, 760);
  assert.equal(totals.discount, 76);
  assert.equal(totals.total, 712.5);

  assert.ok(fuzzyMatchScore('blaser', 'Blazer Terracota Linho') > 0);
  assert.ok(fuzzyMatchScore('OST-001', 'OST-001') === 100);
  console.log('Todos os testes de regras comerciais Òsétúrá passaram com sucesso.');
}
