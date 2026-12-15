export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function computeDiscountPercent(originalPrice: number, promoPrice?: number): number {
  if (!promoPrice || promoPrice <= 0 || promoPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - promoPrice) / originalPrice) * 100);
}

export function effectivePrice(originalPrice: number, promoPrice?: number): number {
  if (promoPrice && promoPrice > 0 && promoPrice < originalPrice) return promoPrice;
  return originalPrice;
}

export function fuzzyMatchScore(queryText: string, candidate: string): number {
  const q = queryText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  const c = candidate
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  if (!q) return 1;
  if (c.includes(q)) return 100;

  const qTokens = q.split(/\s+/).filter(Boolean);
  const cWords = c.split(/\s+/).filter(Boolean);
  let totalScore = 0;

  for (const qt of qTokens) {
    let bestWord = 0;
    for (const cw of cWords) {
      if (cw.includes(qt)) {
        bestWord = Math.max(bestWord, 85);
        continue;
      }
      if (Math.abs(cw.length - qt.length) <= 2 && qt.length >= 3) {
        let diffs = Math.abs(cw.length - qt.length);
        const len = Math.min(cw.length, qt.length);
        for (let i = 0; i < len; i++) {
          if (cw[i] !== qt[i]) diffs++;
        }
        if (diffs <= 2) {
          bestWord = Math.max(bestWord, 60 - diffs * 12);
        }
      }
    }
    totalScore += bestWord;
  }

  return totalScore / Math.max(1, qTokens.length);
}

export function formatCep(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function safeExternalHref(url?: string): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '#';
}
