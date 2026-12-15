import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  ShoppingBag,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { effectivePrice, formatBRL } from '../utils/format.ts';
import { applySeo } from '../utils/seo.ts';

interface ProductDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function ProductDetailPage({ slug, onNavigate }: ProductDetailPageProps) {
  const { products, reviews, favorites, toggleFavorite, addToCart, user, submitReview, showToast } =
    useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug) || products[0],
    [products, slug]
  );

  const [selectedColor, setSelectedColor] = useState(product?.colors[0]?.name || '');
  const [selectedSize, setSelectedSize] = useState(product?.sizes[0] || '');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    setSelectedColor(product.colors[0]?.name || '');
    setSelectedSize(product.sizes[0] || '');
    setActiveImageIdx(0);

    applySeo({
      title: `${product.name} | Òsétúrá`,
      description: product.shortDescription,
      path: `/produto/${product.slug}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        sku: product.sku,
        description: product.fullDescription,
        brand: { '@type': 'Brand', name: product.brand || 'Òsétúrá' },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'BRL',
          price: effectivePrice(product.originalPrice, product.promoPrice).toFixed(2),
          availability:
            product.totalStock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
        aggregateRating:
          product.ratingCount > 0
            ? {
                '@type': 'AggregateRating',
                ratingValue: product.ratingAvg,
                reviewCount: product.ratingCount,
              }
            : undefined,
      },
    });
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="font-editorial text-3xl">Peça não encontrada</h1>
        <button
          type="button"
          onClick={() => onNavigate('/produtos')}
          className="mt-4 px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-sm cursor-pointer"
        >
          Voltar ao Catálogo
        </button>
      </div>
    );
  }

  const activeVariant = product.variants.find(
    (v) => v.color === selectedColor && v.size === selectedSize
  );
  const variantStock = activeVariant ? activeVariant.stock : 0;
  const isFav = favorites.includes(product.id);
  const price = effectivePrice(product.originalPrice, product.promoPrice);
  const hasPromo = Boolean(product.promoPrice && product.promoPrice < product.originalPrice);

  const productReviews = reviews.filter((r) => r.productId === product.id && r.approved);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    if (!reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await submitReview(product.id, reviewRating, reviewComment.trim());
      setReviewComment('');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Erro ao enviar avaliação.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb */}
      <nav className="text-xs text-[#5A473C] flex items-center gap-2 mb-6">
        <button type="button" onClick={() => onNavigate('/')} className="hover:text-[#2C1E16] cursor-pointer">
          Início
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => onNavigate(`/categorias?cat=${encodeURIComponent(product.category)}`)}
          className="hover:text-[#2C1E16] cursor-pointer"
        >
          {product.category}
        </button>
        <span>/</span>
        <span className="text-[#2C1E16] truncate">{product.name}</span>
      </nav>

      {/* Módulo principal: Galeria à esquerda + Compra contígua à direita */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/3] bg-[#EFE9DE] border border-[#D8CEC0] overflow-hidden group">
            <img
              src={product.images[activeImageIdx] || product.images[0]}
              alt={`${product.name} — imagem ${activeImageIdx + 1}`}
              referrerPolicy="no-referrer"
              onClick={() => setZoomed((z) => !z)}
              className={`w-full h-full object-cover transition-transform duration-300 cursor-zoom-in ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            />
            <div className="absolute top-3 right-3 flex gap-2">
              <button
                type="button"
                aria-label="Alternar zoom"
                onClick={() => setZoomed((z) => !z)}
                className="w-9 h-9 bg-[#FAF7F2]/90 border border-[#D8CEC0] flex items-center justify-center text-[#2C1E16] cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Visualizar em tela cheia"
                onClick={() => setFullscreenOpen(true)}
                className="w-9 h-9 bg-[#FAF7F2]/90 border border-[#D8CEC0] flex items-center justify-center text-[#2C1E16] cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Imagem anterior"
                  onClick={() =>
                    setActiveImageIdx(
                      (i) => (i - 1 + product.images.length) % product.images.length
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-[#FAF7F2]/85 border border-[#D8CEC0] flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Próxima imagem"
                  onClick={() => setActiveImageIdx((i) => (i + 1) % product.images.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-[#FAF7F2]/85 border border-[#D8CEC0] flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveImageIdx(idx);
                    setZoomed(false);
                  }}
                  className={`w-24 aspect-[4/3] border overflow-hidden shrink-0 cursor-pointer ${
                    idx === activeImageIdx ? 'border-[#A9553B] ring-1 ring-[#A9553B]' : 'border-[#D8CEC0]'
                  }`}
                >
                  <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Módulo Contíguo de Compra */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6 border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 sm:p-8">
          <div>
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.15em] text-[#5A473C]">
              <span>
                {product.category} · {product.collection}
              </span>
              <span className="font-mono">SKU {product.sku}</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2C1E16] mt-2 leading-tight">
              {product.name}
            </h1>
            {product.isDemo && (
              <p className="mt-2 text-xs text-[#A9553B] font-medium">
                Item demonstrativo de apresentação da coleção inicial Òsétúrá.
              </p>
            )}
            <div className="mt-3 flex items-center gap-2 text-xs text-[#5A473C]">
              <div className="flex items-center text-[#B69352]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < Math.round(product.ratingAvg) ? 'fill-[#B69352]' : ''
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono tabular-nums">
                {product.ratingAvg.toFixed(1)} ({product.ratingCount} avaliações)
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#D8CEC0]">
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-mono tabular-nums font-semibold text-[#2C1E16]">
                {formatBRL(price)}
              </span>
              {hasPromo && (
                <>
                  <span className="text-sm font-mono tabular-nums text-[#5A473C] line-through">
                    {formatBRL(product.originalPrice)}
                  </span>
                  <span className="text-xs font-mono text-[#A9553B] font-medium">
                    -{product.discountPercent}%
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-[#5A473C] mt-1">
              Em até 6x sem juros no cartão ou via PIX · Sem boleto bancário
            </p>
          </div>

          <p className="text-sm text-[#5A473C] leading-relaxed">{product.shortDescription}</p>

          {/* Seletor de Cor */}
          <div>
            <div className="flex justify-between text-xs mb-2">
              <span className="uppercase tracking-wider text-[#5A473C]">Cor selecionada</span>
              <span className="font-medium text-[#2C1E16]">{selectedColor}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.colors.map((c) => {
                const active = selectedColor === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    className={`px-3 py-2 border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'border-[#2C1E16] bg-[#FAF7F2] font-medium'
                        : 'border-[#D8CEC0] bg-transparent hover:border-[#5A473C]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 border border-[#2C1E16]/30"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seletor de Tamanho com Estoque Independente */}
          <div>
            <div className="flex justify-between text-xs mb-2">
              <span className="uppercase tracking-wider text-[#5A473C]">Tamanho</span>
              <span className="font-mono tabular-nums text-[#5A473C]">
                {variantStock > 0
                  ? `${variantStock} ${variantStock === 1 ? 'unidade disponível' : 'unidades disponíveis'}`
                  : 'Indisponível nesta combinação'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => {
                const match = product.variants.find(
                  (v) => v.color === selectedColor && v.size === sz
                );
                const stockForBtn = match ? match.stock : 0;
                const active = selectedSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`min-w-[44px] h-10 px-3 border text-xs font-mono transition-colors cursor-pointer ${
                      active
                        ? 'border-[#2C1E16] bg-[#2C1E16] text-[#FAF7F2]'
                        : stockForBtn > 0
                        ? 'border-[#D8CEC0] bg-[#FAF7F2] text-[#2C1E16] hover:border-[#2C1E16]'
                        : 'border-[#D8CEC0]/60 bg-[#EFE9DE] text-[#5A473C]/50 line-through'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={variantStock <= 0}
              onClick={() => addToCart(product, selectedColor, selectedSize, 1)}
              className="flex-1 py-3.5 px-6 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium hover:bg-[#8E442D] transition-colors disabled:bg-[#D8CEC0] disabled:text-[#5A473C] flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {variantStock > 0 ? 'Adicionar à Sacola' : 'Variação Esgotada'}
            </button>
            <button
              type="button"
              aria-label="Favoritar produto"
              onClick={() => void toggleFavorite(product.id)}
              className="w-12 border border-[#2C1E16] flex items-center justify-center hover:bg-[#FAF7F2] cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isFav ? 'fill-[#A9553B] text-[#A9553B]' : 'text-[#2C1E16]'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Descrição completa + Ficha técnica do tecido */}
      <section className="mt-14 pt-10 border-t border-[#D8CEC0] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
            Detalhes da Peça
          </h2>
          <p className="text-sm text-[#5A473C] leading-relaxed">{product.fullDescription}</p>
        </div>
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs border border-[#D8CEC0] bg-[#EFE9DE]/30 p-6">
          <div>
            <p className="uppercase tracking-wider text-[#5A473C] mb-1">Composição do Tecido</p>
            <p className="text-[#2C1E16] font-medium">{product.fabricComposition}</p>
          </div>
          <div>
            <p className="uppercase tracking-wider text-[#5A473C] mb-1">Fabricação</p>
            <p className="text-[#2C1E16] font-medium">{product.manufacturingInfo}</p>
          </div>
          <div>
            <p className="uppercase tracking-wider text-[#5A473C] mb-1">Instruções de Lavagem</p>
            <p className="text-[#2C1E16] font-medium">{product.washingInstructions}</p>
          </div>
          <div>
            <p className="uppercase tracking-wider text-[#5A473C] mb-1">Peso & Dimensões (Frete)</p>
            <p className="text-[#2C1E16] font-mono tabular-nums">
              {product.weightGrams}g · {product.dimensionsCm.length}×{product.dimensionsCm.width}×
              {product.dimensionsCm.height} cm
            </p>
          </div>
        </div>
      </section>

      {/* Avaliações verificadas */}
      <section className="mt-14 pt-10 border-t border-[#D8CEC0]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
              Avaliações de Clientes
            </h2>
            {productReviews.length === 0 ? (
              <p className="text-sm text-[#5A473C]">
                Ainda não há avaliações publicadas para esta peça.
              </p>
            ) : (
              <div className="divide-y divide-[#D8CEC0]">
                {productReviews.map((rev) => (
                  <article key={rev.id} className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#2C1E16]">
                          {rev.authorName}
                        </span>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#5D6B53]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Compra verificada
                          </span>
                        )}
                      </div>
                      <div className="flex text-[#B69352]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-[#B69352]" />
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-[#5A473C] mt-2">{rev.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6">
            <h3 className="font-editorial text-xl font-semibold text-[#2C1E16]">
              Deixar Avaliação
            </h3>
            <p className="text-xs text-[#5A473C] mt-1 mb-4">
              Exclusivo para clientes autenticados que adquiriram este produto. Publicação sujeita à
              moderação.
            </p>
            {user ? (
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">Nota</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'estrela' : 'estrelas'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#5A473C] mb-1">Comentário</label>
                  <textarea
                    rows={3}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Compartilhe caimento, conforto e acabamento da peça..."
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
                  />
                </div>
                {reviewError && <p className="text-xs text-[#A9553B]">{reviewError}</p>}
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] transition-colors cursor-pointer"
                >
                  {submittingReview ? 'Enviando...' : 'Enviar Avaliação'}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  showToast('Faça login para avaliar peças adquiridas.');
                  onNavigate('/entrar');
                }}
                className="w-full py-3 border border-[#2C1E16] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
              >
                Entrar para Avaliar
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Lightbox tela cheia */}
      {fullscreenOpen && (
        <div className="fixed inset-0 z-50 bg-[#2C1E16]/95 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Fechar visualização"
            onClick={() => setFullscreenOpen(false)}
            className="absolute top-5 right-5 p-2 text-[#FAF7F2] hover:text-[#B69352] cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={product.images[activeImageIdx] || product.images[0]}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="max-h-[90vh] max-w-[92vw] object-contain"
          />
        </div>
      )}
    </div>
  );
}
