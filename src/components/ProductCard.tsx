import React, { useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import type { Product } from '../types/ecommerce.ts';
import { effectivePrice, formatBRL } from '../utils/format.ts';

interface ProductCardProps {
  product: Product;
  onNavigate: (path: string) => void;
}

export function ProductCard({ product, onNavigate }: ProductCardProps) {
  const { favorites, toggleFavorite, addToCart } = useStore();
  const [imgError, setImgError] = useState(false);

  const isFav = favorites.includes(product.id);
  const price = effectivePrice(product.originalPrice, product.promoPrice);
  const hasPromo = Boolean(product.promoPrice && product.promoPrice < product.originalPrice);
  const availableVariant = product.variants.find((v) => v.stock > 0);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!availableVariant) return;
    addToCart(product, availableVariant.color, availableVariant.size, 1);
  };

  return (
    <article
      onClick={() => onNavigate(`/produto/${product.slug}`)}
      className="group cursor-pointer flex flex-col bg-transparent transition-transform duration-200 hover:-translate-y-0.5"
    >
      {/* Imagem 65-75% do card sobre fundo bege neutro */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE9DE] border border-[#D8CEC0]/70">
        {!imgError && product.images[0] ? (
          <img
            src={product.images[0]}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#EFE9DE] to-[#E4DACB]">
            <span className="font-editorial text-xl text-[#2C1E16]">{product.name}</span>
            <span className="text-xs text-[#5A473C] mt-1">{product.category}</span>
          </div>
        )}

        <button
          type="button"
          aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          onClick={(e) => {
            e.stopPropagation();
            void toggleFavorite(product.id);
          }}
          className="absolute top-3 right-3 w-9 h-9 bg-[#FAF7F2]/90 border border-[#D8CEC0] flex items-center justify-center text-[#2C1E16] hover:text-[#A9553B] transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-[#A9553B] text-[#A9553B]' : ''}`} />
        </button>

        {availableVariant && (
          <button
            type="button"
            onClick={handleQuickAdd}
            className="
              absolute bottom-3 right-3 px-3 py-2 bg-[#2C1E16]/90 text-[#FAF7F2] text-xs font-medium
              opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-150
              flex items-center gap-1.5 hover:bg-[#A9553B] cursor-pointer whitespace-nowrap
            "
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Adicionar ({availableVariant.size})
          </button>
        )}
      </div>

      {/* Metadados limpos sem pílulas */}
      <div className="pt-3.5 flex flex-col flex-1 justify-between gap-1.5">
        <div>
          <div className="flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-[#5A473C]">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.collection || product.subcategory}</span>
            {product.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#A9553B]">Demo</span>
              </>
            )}
          </div>
          <h3 className="mt-1 text-base font-semibold text-[#2C1E16] leading-snug group-hover:text-[#A9553B] transition-colors">
            {product.name}
          </h3>
        </div>

        <div className="flex items-baseline gap-2.5 pt-1">
          <span className="text-[15px] font-mono tabular-nums font-medium text-[#2C1E16]">
            {formatBRL(price)}
          </span>
          {hasPromo && (
            <>
              <span className="text-xs font-mono tabular-nums text-[#5A473C] line-through">
                {formatBRL(product.originalPrice)}
              </span>
              <span className="text-xs font-mono tabular-nums text-[#A9553B]">
                -{product.discountPercent}%
              </span>
            </>
          )}
          {product.totalStock === 0 && (
            <span className="text-xs text-[#A9553B] font-medium ml-auto">Esgotado</span>
          )}
        </div>
      </div>
    </article>
  );
}
