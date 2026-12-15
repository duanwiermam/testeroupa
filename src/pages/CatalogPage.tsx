import React, { useMemo, useState } from 'react';
import { Copy, History, Search, SlidersHorizontal, Tag, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import type { ProductCategory } from '../types/ecommerce.ts';
import { effectivePrice, formatBRL, fuzzyMatchScore } from '../utils/format.ts';

interface CatalogPageProps {
  mode: 'produtos' | 'categorias' | 'colecoes' | 'promocoes' | 'busca';
  initialQuery?: string;
  initialCategory?: string;
  initialFilter?: string;
  onNavigate: (path: string) => void;
}

const CATEGORIES: ProductCategory[] = [
  'Feminino',
  'Masculino',
  'Infantil',
  'Jovem',
  'Acessórios',
];

export function CatalogPage({
  mode,
  initialQuery = '',
  initialCategory = '',
  initialFilter = '',
  onNavigate,
}: CatalogPageProps) {
  const {
    products,
    promotions,
    searchHistory,
    addSearchHistory,
    clearSearchHistory,
    showToast,
  } = useStore();

  const [queryText, setQueryText] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');
  const [selectedCollection, setSelectedCollection] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedStyle, setSelectedStyle] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<number>(2000);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyNew, setOnlyNew] = useState(initialFilter === 'novidades');
  const [onlyBestSeller, setOnlyBestSeller] = useState(initialFilter === 'mais-vendidos');
  const [onlyPromo, setOnlyPromo] = useState(mode === 'promocoes');
  const [sortBy, setSortBy] = useState<'relevancia' | 'lancamento' | 'preco-asc' | 'preco-desc' | 'popularidade'>('relevancia');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const availableColors = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => p.colors.forEach((c) => map.set(c.name, c.hex)));
    return Array.from(map.entries());
  }, [products]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.sizes.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [products]);

  const availableSubcategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.subcategory) set.add(p.subcategory);
    });
    return Array.from(set);
  }, [products]);

  const availableCollections = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.collection) set.add(p.collection);
    });
    return Array.from(set);
  }, [products]);

  const availableStyles = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.style) set.add(p.style);
    });
    return Array.from(set);
  }, [products]);

  const suggestions = useMemo(() => {
    const q = queryText.trim();
    if (q.length < 2) return [];
    return products
      .filter((p) => {
        const hay = `${p.name} ${p.sku} ${p.category} ${p.collection}`;
        return fuzzyMatchScore(q, hay) >= 45;
      })
      .slice(0, 5);
  }, [queryText, products]);

  const filteredProducts = useMemo(() => {
    const scored = products
      .map((p) => {
        const price = effectivePrice(p.originalPrice, p.promoPrice);
        if (selectedCategory && p.category !== selectedCategory) return null;
        if (selectedSubcategory && p.subcategory !== selectedSubcategory) return null;
        if (selectedCollection && p.collection !== selectedCollection) return null;
        if (selectedStyle && p.style !== selectedStyle) return null;
        if (selectedColor && !p.colors.some((c) => c.name === selectedColor)) return null;
        if (selectedSize && !p.sizes.includes(selectedSize)) return null;
        if (price > maxPrice) return null;
        if (onlyInStock && p.totalStock <= 0) return null;
        if (onlyNew && !p.isNew) return null;
        if (onlyBestSeller && !p.isBestSeller) return null;
        if (onlyPromo && !(p.promoPrice && p.promoPrice < p.originalPrice)) return null;

        let relevance = 1;
        if (queryText.trim()) {
          const hay = `${p.name} ${p.sku} ${p.category} ${p.subcategory} ${p.collection} ${p.shortDescription} ${p.fullDescription}`;
          relevance = fuzzyMatchScore(queryText, hay);
          if (relevance < 35) return null;
        }
        return { product: p, relevance, price };
      })
      .filter((x): x is { product: typeof products[number]; relevance: number; price: number } => x !== null);

    scored.sort((a, b) => {
      switch (sortBy) {
        case 'preco-asc':
          return a.price - b.price;
        case 'preco-desc':
          return b.price - a.price;
        case 'popularidade':
          return b.product.salesCount - a.product.salesCount;
        case 'lancamento':
          return Number(b.product.isNew) - Number(a.product.isNew);
        default:
          return b.relevance - a.relevance;
      }
    });

    return scored.map((s) => s.product);
  }, [
    products,
    selectedCategory,
    selectedSubcategory,
    selectedCollection,
    selectedStyle,
    selectedColor,
    selectedSize,
    maxPrice,
    onlyInStock,
    onlyNew,
    onlyBestSeller,
    onlyPromo,
    queryText,
    sortBy,
  ]);

  const resetFilters = () => {
    setSelectedCategory('');
    setSelectedSubcategory('');
    setSelectedCollection('');
    setSelectedColor('');
    setSelectedSize('');
    setSelectedStyle('');
    setMaxPrice(2000);
    setOnlyInStock(false);
    setOnlyNew(false);
    setOnlyBestSeller(false);
    setOnlyPromo(mode === 'promocoes');
    setQueryText('');
  };

  const pageTitle =
    mode === 'categorias'
      ? selectedCategory || 'Categorias Òsétúrá'
      : mode === 'colecoes'
      ? selectedCollection || 'Coleções Autorais'
      : mode === 'promocoes'
      ? 'Promoções & Campanhas'
      : mode === 'busca'
      ? 'Busca Inteligente'
      : 'Catálogo Completo';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Cabeçalho da página */}
      <div className="pb-8 border-b border-[#D8CEC0]">
        <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-2">Òsétúrá</p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#2C1E16]">
            {pageTitle}
          </h1>
          <p className="text-xs font-mono tabular-nums text-[#5A473C]">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'peça encontrada' : 'peças encontradas'}
          </p>
        </div>

        {/* Barra de busca inteligente */}
        <div className="mt-6 relative">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (queryText.trim()) addSearchHistory(queryText);
            }}
            className="flex border border-[#D8CEC0] bg-white/80"
          >
            <div className="flex items-center pl-4 text-[#5A473C]">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Buscar por nome, código SKU, categoria, tecido ou descrição..."
              className="flex-1 px-3 py-3 text-sm bg-transparent focus:outline-none"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                className="px-3 text-[#5A473C] hover:text-[#2C1E16] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Sugestões automáticas */}
          {suggestions.length > 0 && (
            <div className="mt-1 border border-[#D8CEC0] bg-[#FAF7F2] divide-y divide-[#D8CEC0]/60">
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    addSearchHistory(item.name);
                    onNavigate(`/produto/${item.slug}`);
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs flex items-center justify-between hover:bg-[#EFE9DE] cursor-pointer"
                >
                  <span>
                    <strong className="text-[#2C1E16]">{item.name}</strong>{' '}
                    <span className="text-[#5A473C]">· {item.sku} · {item.category}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#2C1E16]">
                    {formatBRL(effectivePrice(item.originalPrice, item.promoPrice))}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Histórico de pesquisas */}
          {searchHistory.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#5A473C]">
              <History className="w-3.5 h-3.5" />
              <span>Recentes:</span>
              {searchHistory.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQueryText(term)}
                  className="underline underline-offset-2 hover:text-[#A9553B] cursor-pointer"
                >
                  {term}
                </button>
              ))}
              <button
                type="button"
                onClick={clearSearchHistory}
                className="ml-2 text-[#A9553B] hover:underline cursor-pointer"
              >
                Limpar histórico
              </button>
            </div>
          )}
        </div>

        {/* Campanhas & Cupons na página de Promoções */}
        {mode === 'promocoes' && promotions.length > 0 && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {promotions
              .filter((pr) => pr.active)
              .map((promo) => (
                <div
                  key={promo.id}
                  className="border border-[#D8CEC0] bg-[#EFE9DE]/60 p-5 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#A9553B] font-medium">
                      <Tag className="w-3.5 h-3.5" />
                      <span>Campanha Ativa</span>
                    </div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16] mt-1">
                      {promo.name}
                    </h2>
                    <p className="text-xs text-[#5A473C] mt-1">{promo.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(promo.code);
                      showToast(`Cupom ${promo.code} copiado!`);
                    }}
                    className="px-4 py-2.5 border border-[#2C1E16] bg-[#FAF7F2] text-xs font-mono font-semibold text-[#2C1E16] hover:bg-[#2C1E16] hover:text-[#FAF7F2] transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {promo.code}
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        )}

        {/* Seletores rápidos por Categoria / Coleção */}
        {mode === 'categorias' && (
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                !selectedCategory
                  ? 'bg-[#2C1E16] text-[#FAF7F2]'
                  : 'bg-[#EFE9DE] text-[#2C1E16]'
              }`}
            >
              Todas
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#2C1E16] text-[#FAF7F2]'
                    : 'bg-[#EFE9DE] text-[#2C1E16]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {mode === 'colecoes' && (
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCollection('')}
              className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                !selectedCollection
                  ? 'bg-[#2C1E16] text-[#FAF7F2]'
                  : 'bg-[#EFE9DE] text-[#2C1E16]'
              }`}
            >
              Todas as Coleções
            </button>
            {availableCollections.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setSelectedCollection(col)}
                className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                  selectedCollection === col
                    ? 'bg-[#2C1E16] text-[#FAF7F2]'
                    : 'bg-[#EFE9DE] text-[#2C1E16]'
                }`}
              >
                {col}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Barra de controle Filtros + Ordenação */}
      <div className="py-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#D8CEC0]/60">
        <button
          type="button"
          onClick={() => setFiltersOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#D8CEC0] text-xs font-medium text-[#2C1E16] hover:border-[#2C1E16] cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          {filtersOpen ? 'Ocultar Filtros' : 'Filtrar Peças'}
        </button>

        <div className="flex items-center gap-3 text-xs">
          <label htmlFor="sort-select" className="text-[#5A473C]">
            Ordenar por:
          </label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C1E16] focus:outline-none"
          >
            <option value="relevancia">Relevância</option>
            <option value="lancamento">Lançamento</option>
            <option value="popularidade">Mais vendidos</option>
            <option value="preco-asc">Menor preço</option>
            <option value="preco-desc">Maior preço</option>
          </select>
        </div>
      </div>

      {/* Painel de Filtros Avançados */}
      {filtersOpen && (
        <div className="py-6 border-b border-[#D8CEC0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 bg-[#EFE9DE]/35 px-5 mt-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5A473C] mb-2">
              Categoria & Subcategoria
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs mb-2"
            >
              <option value="">Todas categorias</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={selectedSubcategory}
              onChange={(e) => setSelectedSubcategory(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
            >
              <option value="">Todas subcategorias</option>
              {availableSubcategories.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5A473C] mb-2">
              Cor & Tamanho
            </label>
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs mb-2"
            >
              <option value="">Todas cores</option>
              {availableColors.map(([name]) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
            >
              <option value="">Todos tamanhos</option>
              {availableSizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5A473C] mb-2">
              Estilo & Faixa de Preço (até {formatBRL(maxPrice)})
            </label>
            <select
              value={selectedStyle}
              onChange={(e) => setSelectedStyle(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs mb-3"
            >
              <option value="">Todos estilos</option>
              {availableStyles.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <input
              type="range"
              min={150}
              max={2000}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#A9553B]"
            />
          </div>

          <div className="flex flex-col justify-between gap-2 text-xs">
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="accent-[#A9553B]"
                />
                <span>Somente em estoque</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyNew}
                  onChange={(e) => setOnlyNew(e.target.checked)}
                  className="accent-[#A9553B]"
                />
                <span>Novidades</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyBestSeller}
                  onChange={(e) => setOnlyBestSeller(e.target.checked)}
                  className="accent-[#A9553B]"
                />
                <span>Mais vendidos</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyPromo}
                  onChange={(e) => setOnlyPromo(e.target.checked)}
                  className="accent-[#A9553B]"
                />
                <span>Em promoção</span>
              </label>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-left text-[#A9553B] underline cursor-pointer pt-2"
            >
              Limpar todos os filtros
            </button>
          </div>
        </div>
      )}

      {/* Grade de produtos */}
      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center border border-[#D8CEC0] mt-8 bg-[#EFE9DE]/30 p-8">
          <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
            Nenhuma peça corresponde aos filtros atuais
          </h2>
          <p className="text-sm text-[#5A473C] mt-2 mb-6">
            Ajuste os critérios de busca ou redefina os filtros para explorar todo o acervo Òsétúrá.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] transition-colors cursor-pointer"
          >
            Redefinir Filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12 pt-8">
          {filteredProducts.map((p) => (
            <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  );
}
