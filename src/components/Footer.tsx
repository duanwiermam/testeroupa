import React, { useState } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { safeExternalHref } from '../utils/format.ts';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { siteConfig, subscribeNewsletter } = useStore();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!consent) {
      setErrorMsg('Marque o aceite da Política de Privacidade (LGPD) para prosseguir.');
      return;
    }
    setSubmitting(true);
    try {
      await subscribeNewsletter(email);
      setStatusMsg('Inscrição confirmada! Acompanhe nossos lançamentos e campanhas.');
      setEmail('');
      setConsent(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao inscrever e-mail.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#EFE9DE] border-t border-[#D8CEC0] text-[#2C1E16] mt-20">
      {/* Newsletter Editorial */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-[#D8CEC0]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs uppercase tracking-[0.18em] text-[#5A473C] mb-2">
              Correspondência Òsétúrá
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-balance">
              Receba lançamentos, arquivos vintage e convites privados.
            </h2>
          </div>
          <form onSubmit={handleNewsletter} className="lg:col-span-6 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu melhor e-mail"
                className="flex-1 px-4 py-3 bg-[#FAF7F2] border border-[#D8CEC0] text-sm text-[#2C1E16] placeholder:text-[#5A473C]/70 focus:outline-none focus:border-[#A9553B]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#A9553B] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                {submitting ? 'Enviando...' : 'Inscrever-se'}
              </button>
            </div>
            <label className="flex items-start gap-2 text-xs text-[#5A473C] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#A9553B]"
              />
              <span>
                Concordo em receber comunicações da Òsétúrá e aceito a{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/privacidade')}
                  className="underline hover:text-[#2C1E16] cursor-pointer"
                >
                  Política de Privacidade (LGPD)
                </button>
                . Descadastro disponível a qualquer momento.
              </span>
            </label>
            {statusMsg && <p className="text-xs text-[#5D6B53] font-medium">{statusMsg}</p>}
            {errorMsg && <p className="text-xs text-[#A9553B] font-medium">{errorMsg}</p>}
          </form>
        </div>
      </div>

      {/* Colunas Institucionais */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
        <div>
          <span className="font-editorial text-2xl font-semibold block mb-3">Òsétúrá</span>
          <p className="text-xs text-[#5A473C] leading-relaxed mb-4">
            Moda contemporânea com referências vintage para os públicos feminino, masculino,
            infantil e jovem.
          </p>
          <p className="text-xs text-[#5A473C]">{siteConfig.contactAddress}</p>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-[0.16em] text-[#5A473C] font-semibold mb-4">
            Navegação
          </h3>
          <ul className="space-y-2 text-[#2C1E16]">
            {[
              ['Catálogo Completo', '/produtos'],
              ['Categorias', '/categorias'],
              ['Coleções', '/colecoes'],
              ['Promoções', '/promocoes'],
              ['Rastreamento de Pedidos', '/rastreamento'],
            ].map(([label, path]) => (
              <li key={path}>
                <a
                  href={path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(path);
                  }}
                  className="hover:text-[#A9553B] transition-colors"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-[0.16em] text-[#5A473C] font-semibold mb-4">
            Institucional & LGPD
          </h3>
          <ul className="space-y-2 text-[#2C1E16]">
            {[
              ['Sobre a Òsétúrá', '/sobre'],
              ['Perguntas Frequentes (FAQ)', '/faq'],
              ['Fale Conosco', '/contato'],
              ['Política de Trocas e Devoluções', '/trocas-e-devolucoes'],
              ['Política de Privacidade (LGPD)', '/privacidade'],
              ['Termos de Uso', '/termos'],
            ].map(([label, path]) => (
              <li key={path}>
                <a
                  href={path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(path);
                  }}
                  className="hover:text-[#A9553B] transition-colors"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-[0.16em] text-[#5A473C] font-semibold mb-4">
            Atendimento & Redes
          </h3>
          <p className="text-xs text-[#5A473C] mb-1">WhatsApp: {siteConfig.contactPhone}</p>
          <p className="text-xs text-[#5A473C] mb-4">{siteConfig.contactEmail}</p>
          <div className="flex flex-wrap gap-4 text-xs font-medium">
            {siteConfig.instagramUrl && (
              <a
                href={safeExternalHref(siteConfig.instagramUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-[#A9553B]"
              >
                Instagram
              </a>
            )}
            {siteConfig.facebookUrl && (
              <a
                href={safeExternalHref(siteConfig.facebookUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-[#A9553B]"
              >
                Facebook
              </a>
            )}
            {siteConfig.tiktokUrl && (
              <a
                href={safeExternalHref(siteConfig.tiktokUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-[#A9553B]"
              >
                TikTok
              </a>
            )}
          </div>
          <p className="text-xs text-[#5A473C] mt-6">
            Pagamentos aceitos: PIX, Cartão de Crédito/Débito, Apple Pay, Google Pay, Mercado Pago e
            PayPal.
          </p>
        </div>
      </div>

      <div className="border-t border-[#D8CEC0] py-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-[#5A473C]">
        <span>© {new Date().getFullYear()} Òsétúrá. Todos os direitos reservados.</span>
        <span>Elegância contemporânea com referências vintage.</span>
      </div>
    </footer>
  );
}
