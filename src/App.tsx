import React, { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { WhatsAppButton } from './components/WhatsAppButton.tsx';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { AccountAndOrdersPage } from './pages/AccountAndOrdersPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CartAndCheckoutPage } from './pages/CartAndCheckoutPage.tsx';
import { CatalogPage } from './pages/CatalogPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { InstitutionalPage } from './pages/InstitutionalPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { applySeo } from './utils/seo.ts';

function AppShell() {
  const { toastMessage } = useStore();
  const [route, setRoute] = useState<string>(() => window.location.pathname + window.location.search);

  const navigate = useCallback((nextPath: string) => {
    const target = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    window.history.pushState({}, '', target);
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [pathname, searchStr] = route.split('?');
  const params = new URLSearchParams(searchStr || '');

  useEffect(() => {
    if (pathname.startsWith('/produto/')) return;
    const titles: Record<string, [string, string]> = {
      '/': [
        'Òsétúrá — Moda Contemporânea com Referências Vintage',
        'Explore vestuário feminino, masculino, infantil, jovem e acessórios autorais da Òsétúrá.',
      ],
      '/produtos': [
        'Catálogo Completo | Òsétúrá',
        'Confira todas as peças de alfaiataria, linho e acessórios da Òsétúrá.',
      ],
      '/categorias': [
        'Categorias | Òsétúrá',
        'Navegue pelas coleções Feminino, Masculino, Infantil, Jovem e Acessórios.',
      ],
      '/colecoes': [
        'Coleções Autorais | Òsétúrá',
        'Descubra as coleções Solar Essencial, Raízes Urbanas e Arquivo Vintage.',
      ],
      '/promocoes': [
        'Promoções & Cupons | Òsétúrá',
        'Aproveite peças em oferta e cupons exclusivos na loja oficial Òsétúrá.',
      ],
      '/busca': ['Busca Inteligente | Òsétúrá', 'Encontre peças por nome, SKU ou coleção.'],
      '/sobre': ['Sobre a Òsétúrá', 'Conheça a história, os valores e a estética atemporal da Òsétúrá.'],
      '/contato': ['Contato | Òsétúrá', 'Fale com o atendimento personalizado da Òsétúrá.'],
      '/privacidade': ['Privacidade & LGPD | Òsétúrá', 'Política de privacidade e proteção de dados da Òsétúrá.'],
      '/trocas-e-devolucoes': [
        'Trocas e Devoluções | Òsétúrá',
        'Saiba como solicitar troca ou devolução na loja Òsétúrá.',
      ],
      '/termos': ['Termos de Uso | Òsétúrá', 'Termos e condições de compra da plataforma Òsétúrá.'],
    };
    const [title, description] = titles[pathname] || titles['/'];
    applySeo({ title, description, path: pathname });
  }, [pathname]);

  const renderPage = () => {
    if (pathname === '/' || pathname === '') {
      return <HomePage onNavigate={navigate} />;
    }
    if (pathname === '/produtos') {
      return (
        <CatalogPage
          key={route}
          mode="produtos"
          initialFilter={params.get('filtro') || ''}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/categorias') {
      return (
        <CatalogPage
          key={route}
          mode="categorias"
          initialCategory={params.get('cat') || ''}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/colecoes') {
      return <CatalogPage key={route} mode="colecoes" onNavigate={navigate} />;
    }
    if (pathname === '/promocoes') {
      return <CatalogPage key={route} mode="promocoes" onNavigate={navigate} />;
    }
    if (pathname === '/busca') {
      return (
        <CatalogPage
          key={route}
          mode="busca"
          initialQuery={params.get('q') || ''}
          onNavigate={navigate}
        />
      );
    }
    if (pathname.startsWith('/produto/')) {
      const slug = decodeURIComponent(pathname.replace('/produto/', ''));
      return <ProductDetailPage key={slug} slug={slug} onNavigate={navigate} />;
    }
    if (pathname === '/favoritos') {
      return <CartAndCheckoutPage mode="favoritos" onNavigate={navigate} />;
    }
    if (pathname === '/carrinho') {
      return <CartAndCheckoutPage mode="carrinho" onNavigate={navigate} />;
    }
    if (pathname === '/checkout') {
      return <CartAndCheckoutPage mode="checkout" onNavigate={navigate} />;
    }
    if (pathname === '/entrar') {
      return <AccountAndOrdersPage mode="entrar" onNavigate={navigate} />;
    }
    if (pathname === '/minha-conta') {
      return <AccountAndOrdersPage mode="minha-conta" onNavigate={navigate} />;
    }
    if (pathname === '/meus-pedidos') {
      return <AccountAndOrdersPage mode="meus-pedidos" onNavigate={navigate} />;
    }
    if (pathname === '/rastreamento') {
      return <AccountAndOrdersPage mode="rastreamento" onNavigate={navigate} />;
    }
    if (pathname === '/sobre') {
      return <InstitutionalPage mode="sobre" onNavigate={navigate} />;
    }
    if (pathname === '/contato') {
      return <InstitutionalPage mode="contato" onNavigate={navigate} />;
    }
    if (pathname === '/faq') {
      return <InstitutionalPage mode="faq" onNavigate={navigate} />;
    }
    if (pathname === '/privacidade') {
      return <InstitutionalPage mode="privacidade" onNavigate={navigate} />;
    }
    if (pathname === '/trocas-e-devolucoes') {
      return <InstitutionalPage mode="trocas-e-devolucoes" onNavigate={navigate} />;
    }
    if (pathname === '/termos') {
      return <InstitutionalPage mode="termos" onNavigate={navigate} />;
    }
    if (pathname === '/admin') {
      return <AdminPage onNavigate={navigate} />;
    }
    return <HomePage onNavigate={navigate} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2C1E16]">
      <Header currentPath={route} onNavigate={navigate} />
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />
      <CartDrawer onNavigate={navigate} />
      <WhatsAppButton />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 max-w-sm bg-[#2C1E16] text-[#FAF7F2] px-4 py-3 text-xs border border-[#B69352]/40 shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
