import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, ShieldCheck, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Header({ currentPath, onNavigate }: HeaderProps) {
  const { user, isAdmin, cartCount, favorites, setCartOpen, addSearchHistory } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const primaryNav = [
    { label: 'Feminino', path: '/categorias?cat=Feminino' },
    { label: 'Masculino', path: '/categorias?cat=Masculino' },
    { label: 'Infantil', path: '/categorias?cat=Infantil' },
    { label: 'Jovem', path: '/categorias?cat=Jovem' },
    { label: 'Coleções', path: '/colecoes' },
  ];

  const allDrawerLinks = [
    { label: 'Início', path: '/' },
    { label: 'Feminino', path: '/categorias?cat=Feminino' },
    { label: 'Masculino', path: '/categorias?cat=Masculino' },
    { label: 'Infantil', path: '/categorias?cat=Infantil' },
    { label: 'Jovem', path: '/categorias?cat=Jovem' },
    { label: 'Coleções', path: '/colecoes' },
    { label: 'Novidades', path: '/produtos?filtro=novidades' },
    { label: 'Promoções', path: '/promocoes' },
    { label: 'Catálogo Completo', path: '/produtos' },
    { label: 'Sobre a Òsétúrá', path: '/sobre' },
    { label: 'Perguntas Frequentes', path: '/faq' },
    { label: 'Contato', path: '/contato' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      addSearchHistory(trimmed);
      onNavigate(`/busca?q=${encodeURIComponent(trimmed)}`);
    } else {
      onNavigate('/busca');
    }
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#D8CEC0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zona 1: Logotipo + Botão Mobile */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label="Abrir menu de navegação"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-2 -ml-2 text-[#2C1E16] hover:text-[#A9553B] transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1E16] whitespace-nowrap shrink-0"
          >
            Òsétúrá
          </a>
        </div>

        {/* Zona 2: Links principais de navegação (linha única) */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#5A473C]"
        >
          {primaryNav.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors duration-150 ${
                  active
                    ? 'border-[#A9553B] text-[#2C1E16]'
                    : 'border-transparent hover:text-[#2C1E16] hover:border-[#D8CEC0]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zona 3: Ações essenciais do usuário */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            aria-label="Pesquisar produtos"
            onClick={() => setSearchOpen((prev) => !prev)}
            className="p-2 text-[#2C1E16] hover:text-[#A9553B] transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <a
            href="/favoritos"
            aria-label="Favoritos"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/favoritos');
            }}
            className="relative p-2 text-[#2C1E16] hover:text-[#A9553B] transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <Heart className="w-[18px] h-[18px]" />
            {favorites.length > 0 && (
              <span className="ml-1 text-[11px] font-mono tabular-nums text-[#A9553B]">
                {favorites.length}
              </span>
            )}
          </a>

          <a
            href={user ? '/minha-conta' : '/entrar'}
            aria-label={user ? 'Minha Conta' : 'Entrar ou cadastrar'}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(user ? '/minha-conta' : '/entrar');
            }}
            className="p-2 text-[#2C1E16] hover:text-[#A9553B] transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center gap-1.5"
          >
            <User className="w-[18px] h-[18px]" />
            <span className="hidden md:inline text-xs font-medium whitespace-nowrap shrink-0">
              {user ? 'Conta' : 'Entrar'}
            </span>
          </a>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#D8CEC0] text-[#2C1E16] hover:border-[#A9553B] hover:text-[#A9553B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </button>
          )}

          <button
            type="button"
            aria-label="Abrir sacola de compras"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#2C1E16] text-[#FAF7F2] hover:bg-[#A9553B] transition-colors text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="font-mono tabular-nums">{cartCount}</span>
          </button>
        </div>
      </div>

      {/* Barra de busca expansível */}
      {searchOpen && (
        <div className="border-t border-[#D8CEC0] bg-[#FAF7F2] px-4 py-3">
          <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex items-center gap-2">
            <Search className="w-4 h-4 text-[#5A473C] shrink-0" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome, SKU (ex: OST-FEM-001), tecido ou coleção..."
              className="flex-1 bg-transparent text-sm text-[#2C1E16] placeholder:text-[#5A473C]/70 focus:outline-none py-1.5"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium hover:bg-[#8E442D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Buscar
            </button>
            <button
              type="button"
              aria-label="Fechar busca"
              onClick={() => setSearchOpen(false)}
              className="p-2 text-[#5A473C] hover:text-[#2C1E16] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Menu lateral mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#2C1E16]/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-[#FAF7F2] h-full border-r border-[#D8CEC0] flex flex-col justify-between p-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#D8CEC0]">
                <span className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                  Òsétúrá
                </span>
                <button
                  type="button"
                  aria-label="Fechar menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-[#2C1E16]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSearchSubmit} className="mt-4 flex border border-[#D8CEC0] bg-white/70">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Pesquisar peças ou SKU..."
                  className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none"
                />
                <button type="submit" aria-label="Buscar" className="px-3 text-[#2C1E16]">
                  <Search className="w-4 h-4" />
                </button>
              </form>
              <ul className="mt-6 space-y-1">
                {allDrawerLinks.map((link) => (
                  <li key={link.path}>
                    <a
                      href={link.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(link.path);
                        setMobileMenuOpen(false);
                      }}
                      className="block py-2.5 text-sm font-medium text-[#2C1E16] hover:text-[#A9553B] border-b border-[#D8CEC0]/40"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
                {isAdmin && (
                  <li>
                    <a
                      href="/admin"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('/admin');
                        setMobileMenuOpen(false);
                      }}
                      className="block py-2.5 text-sm font-semibold text-[#A9553B]"
                    >
                      Painel Administrativo
                    </a>
                  </li>
                )}
              </ul>
            </div>
            <div className="pt-6 text-xs text-[#5A473C]">
              <p>Atendimento WhatsApp: +55 79 99142-4372</p>
            </div>
          </aside>
        </div>
      )}
    </header>
  );
}
