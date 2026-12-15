import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { ProductCard } from '../components/ProductCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { IMAGE_ASSETS } from '../data/seedCatalog.ts';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

type EditorialSectionKey =
  | 'novidades'
  | 'mais-vendidos'
  | 'feminino'
  | 'masculino'
  | 'infantil'
  | 'jovem'
  | 'promocoes'
  | 'vintage'
  | 'destaques'
  | 'recomendados';

const SECTION_TABS: Array<{ key: EditorialSectionKey; label: string; link: string }> = [
  { key: 'novidades', label: 'Novidades', link: '/produtos?filtro=novidades' },
  { key: 'mais-vendidos', label: 'Mais vendidos', link: '/produtos?filtro=mais-vendidos' },
  { key: 'feminino', label: 'Coleção feminina', link: '/categorias?cat=Feminino' },
  { key: 'masculino', label: 'Coleção masculina', link: '/categorias?cat=Masculino' },
  { key: 'infantil', label: 'Moda infantil', link: '/categorias?cat=Infantil' },
  { key: 'jovem', label: 'Coleção jovem', link: '/categorias?cat=Jovem' },
  { key: 'promocoes', label: 'Promoções especiais', link: '/promocoes' },
  { key: 'vintage', label: 'Coleção vintage', link: '/colecoes' },
  { key: 'destaques', label: 'Destaques da semana', link: '/produtos?filtro=destaques' },
  { key: 'recomendados', label: 'Produtos recomendados', link: '/produtos' },
];

export function HomePage({ onNavigate }: HomePageProps) {
  const { banners, products, siteConfig } = useStore();
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<EditorialSectionKey>('novidades');

  const activeBanners = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return banners
      .filter((b) => {
        if (!b.active) return false;
        if (b.startAt && today < b.startAt) return false;
        if (b.endAt && today > b.endAt) return false;
        return true;
      })
      .sort((a, b) => a.order - b.order)
      .slice(0, 5);
  }, [banners]);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % activeBanners.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [activeBanners.length]);

  const currentBanner = activeBanners[activeSlide] || activeBanners[0];

  const tabProducts = useMemo(() => {
    switch (activeTab) {
      case 'novidades':
        return products.filter((p) => p.isNew);
      case 'mais-vendidos':
        return [...products].sort((a, b) => b.salesCount - a.salesCount);
      case 'feminino':
        return products.filter((p) => p.category === 'Feminino');
      case 'masculino':
        return products.filter((p) => p.category === 'Masculino');
      case 'infantil':
        return products.filter((p) => p.category === 'Infantil');
      case 'jovem':
        return products.filter((p) => p.category === 'Jovem');
      case 'promocoes':
        return products.filter((p) => p.promoPrice && p.promoPrice < p.originalPrice);
      case 'vintage':
        return products.filter((p) => p.isVintage);
      case 'destaques':
        return products.filter((p) => p.isFeatured);
      case 'recomendados':
        return [...products].sort((a, b) => b.ratingAvg - a.ratingAvg);
      default:
        return products;
    }
  }, [products, activeTab]);

  const displayedProducts = (tabProducts.length > 0 ? tabProducts : products).slice(0, 6);
  const currentTabMeta = SECTION_TABS.find((t) => t.key === activeTab) || SECTION_TABS[0];

  return (
    <div>
      {/* 1. Carrossel Principal (até 5 banners gerenciáveis) */}
      {currentBanner && (
        <section aria-label="Campanha principal" className="relative bg-[#2C1E16] text-[#FAF7F2]">
          <div className="relative h-[520px] sm:h-[600px] lg:h-[640px] w-full overflow-hidden">
            <img
              key={currentBanner.id}
              src={currentBanner.imageUrl}
              alt={currentBanner.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center transition-opacity duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2C1E16]/85 via-[#2C1E16]/35 to-transparent" />

            <div className="absolute inset-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-12 sm:pb-16">
              <div className="max-w-2xl">
                <p className="text-xs uppercase tracking-[0.22em] text-[#E4DACB] mb-2">
                  {currentBanner.subtitle}
                </p>
                <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.06] text-balance">
                  {currentBanner.title}
                </h1>
                <p className="mt-4 text-sm sm:text-base text-[#EFE9DE]/90 max-w-xl leading-relaxed">
                  {currentBanner.description}
                </p>
                <div className="mt-6 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(currentBanner.targetUrl || '/produtos')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#A9553B] text-[#FAF7F2] text-sm font-medium hover:bg-[#8E442D] transition-colors cursor-pointer"
                  >
                    {currentBanner.ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {activeBanners.length > 1 && (
              <div className="absolute bottom-6 right-6 sm:right-10 flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Banner anterior"
                  onClick={() =>
                    setActiveSlide((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
                  }
                  className="w-10 h-10 border border-[#FAF7F2]/40 bg-[#2C1E16]/50 text-[#FAF7F2] flex items-center justify-center hover:bg-[#2C1E16] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2">
                  {activeBanners.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-label={`Ir para banner ${idx + 1}`}
                      onClick={() => setActiveSlide(idx)}
                      className={`h-1.5 transition-all cursor-pointer ${
                        idx === activeSlide ? 'w-7 bg-[#FAF7F2]' : 'w-2.5 bg-[#FAF7F2]/45'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Próximo banner"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % activeBanners.length)}
                  className="w-10 h-10 border border-[#FAF7F2]/40 bg-[#2C1E16]/50 text-[#FAF7F2] flex items-center justify-center hover:bg-[#2C1E16] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Vitrine Curatorial por Segmento (10 coleções/seções acessíveis sem poluição) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#D8CEC0]">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-1">
              Curadoria Òsétúrá
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2C1E16]">
              {currentTabMeta.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(currentTabMeta.link)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2C1E16] hover:text-[#A9553B] transition-colors cursor-pointer self-start md:self-auto"
          >
            Ver seleção completa
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Navegação segmentada funcional para todas as 10 seções solicitadas */}
        <div className="flex items-center gap-2 overflow-x-auto py-5 border-b border-[#D8CEC0]/60">
          {SECTION_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#2C1E16] text-[#FAF7F2]'
                    : 'bg-[#EFE9DE]/70 text-[#5A473C] hover:text-[#2C1E16] hover:bg-[#EFE9DE]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10 pt-8">
          {displayedProducts.map((product) => (
            <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
          ))}
        </div>
      </section>

      {/* 3. Universos Òsétúrá (4 blocos editoriais para públicos e categorias) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              title: 'Feminino',
              desc: 'Linho, seda e alfaiataria solar',
              img: IMAGE_ASSETS.femininoLinen,
              path: '/categorias?cat=Feminino',
            },
            {
              title: 'Masculino',
              desc: 'Sarja japonesa e corte contemporâneo',
              img: IMAGE_ASSETS.masculinoJacket,
              path: '/categorias?cat=Masculino',
            },
            {
              title: 'Infantil & Jovem',
              desc: 'Algodão orgânico e conforto autoral',
              img: IMAGE_ASSETS.infantilJovem,
              path: '/categorias?cat=Infantil',
            },
            {
              title: 'Arquivo Vintage & Couro',
              desc: 'Peças atemporais e acessórios artesanais',
              img: IMAGE_ASSETS.acessoriosCraft,
              path: '/colecoes',
            },
          ].map((block) => (
            <button
              key={block.title}
              type="button"
              onClick={() => onNavigate(block.path)}
              className="group text-left cursor-pointer border border-[#D8CEC0] bg-[#EFE9DE]/40 overflow-hidden"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#EFE9DE]">
                <img
                  src={block.img}
                  alt={block.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] group-hover:text-[#A9553B] transition-colors">
                  {block.title}
                </h3>
                <p className="text-xs text-[#5A473C] mt-1">{block.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Seção Editorial de Identidade e Valores */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#D8CEC0] bg-[#EFE9DE]/55 items-stretch">
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-3">
              Identidade & Valores
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2C1E16] text-balance">
              {siteConfig.aboutTitle}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#5A473C] leading-relaxed">
              {siteConfig.aboutBody}
            </p>
            <blockquote className="mt-6 pt-6 border-t border-[#D8CEC0] font-editorial italic text-xl text-[#2C1E16]">
              “{siteConfig.editorialQuote}”
            </blockquote>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/sobre')}
                className="px-5 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] transition-colors cursor-pointer"
              >
                Conhecer Nossa História
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/promocoes')}
                className="px-5 py-3 border border-[#2C1E16] text-[#2C1E16] text-xs font-medium hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                Campanhas & Cupons
              </button>
            </div>
          </div>
          <div className="lg:col-span-6 min-h-[320px] bg-[#EFE9DE]">
            <img
              src={IMAGE_ASSETS.vintageHeritage}
              alt="Editorial Òsétúrá Arquivo Vintage"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
