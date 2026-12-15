import React, { useEffect, useState } from 'react';
import { ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { IMAGE_ASSETS } from '../data/seedCatalog.ts';
import type { FaqCategory } from '../types/ecommerce.ts';
import { applySeo } from '../utils/seo.ts';

interface InstitutionalPageProps {
  mode: 'sobre' | 'contato' | 'faq' | 'privacidade' | 'trocas-e-devolucoes' | 'termos';
  onNavigate: (path: string) => void;
}

const FAQ_CATEGORIES: FaqCategory[] = [
  'Prazo de entrega',
  'Formas de pagamento',
  'Trocas e devoluções',
  'Rastreamento',
  'Tamanhos e medidas',
  'Cuidados com as peças',
  'Segurança das compras',
  'Atendimento',
];

export function InstitutionalPage({ mode, onNavigate }: InstitutionalPageProps) {
  const { siteConfig, showToast } = useStore();
  const [faqCategory, setFaqCategory] = useState<string>('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(siteConfig.faqItems[0]?.id || null);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactProtocol, setContactProtocol] = useState<string | null>(null);
  const [unsubEmail, setUnsubEmail] = useState('');

  useEffect(() => {
    if (mode === 'faq') {
      applySeo({
        title: 'Perguntas Frequentes | Òsétúrá',
        description: 'Dúvidas sobre entregas, formas de pagamento, trocas, medidas e cuidados com as peças Òsétúrá.',
        path: '/faq',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: siteConfig.faqItems.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      });
    }
  }, [mode, siteConfig.faqItems]);

  if (mode === 'sobre') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C]">Manifesto da Marca</p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#2C1E16]">
              {siteConfig.aboutTitle}
            </h1>
            <p className="text-base text-[#5A473C] leading-relaxed whitespace-pre-line">
              {siteConfig.aboutBody}
            </p>
            <blockquote className="pt-4 border-t border-[#D8CEC0] font-editorial italic text-2xl text-[#2C1E16]">
              “{siteConfig.editorialQuote}”
            </blockquote>
          </div>
          <div className="lg:col-span-6 aspect-[16/10] bg-[#EFE9DE] border border-[#D8CEC0] overflow-hidden">
            <img
              src={IMAGE_ASSETS.heroEditorial}
              alt="Editorial Òsétúrá"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'contato') {
    const handleContactSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: contactName,
            email: contactEmail,
            subject: contactSubject,
            message: contactMessage,
          }),
        });
        const data = (await res.json()) as { protocol?: string; error?: string };
        if (!res.ok) throw new Error(data.error || 'Erro ao enviar mensagem.');
        setContactProtocol(data.protocol || 'OST-ATD');
        setContactName('');
        setContactEmail('');
        setContactSubject('');
        setContactMessage('');
        showToast('Mensagem recebida pelo nosso atendimento.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro no envio.');
      }
    };

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-2">Atendimento</p>
        <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16] pb-6 border-b border-[#D8CEC0]">
          Fale com a Òsétúrá
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
          <div className="lg:col-span-5 space-y-5 text-sm text-[#5A473C]">
            <p className="leading-relaxed">
              Nosso atelier está disponível para auxiliar com medidas, pedidos corporativos, trocas e
              consultoria de estilo.
            </p>
            <div className="space-y-3 pt-2">
              <p className="flex items-center gap-2 text-[#2C1E16]">
                <Phone className="w-4 h-4 text-[#A9553B]" />
                {siteConfig.contactPhone}
              </p>
              <p className="flex items-center gap-2 text-[#2C1E16]">
                <Mail className="w-4 h-4 text-[#A9553B]" />
                {siteConfig.contactEmail}
              </p>
              <p className="flex items-start gap-2 text-[#2C1E16]">
                <MapPin className="w-4 h-4 text-[#A9553B] mt-0.5 shrink-0" />
                {siteConfig.contactAddress}
              </p>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-4"
          >
            {contactProtocol && (
              <div className="border border-[#5D6B53] bg-[#FAF7F2] p-3 text-xs text-[#5D6B53]">
                Mensagem registrada sob o protocolo <strong>{contactProtocol}</strong>. Responderemos
                em breve.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                placeholder="Seu nome"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Seu e-mail"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Assunto"
              value={contactSubject}
              onChange={(e) => setContactSubject(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
            />
            <textarea
              rows={4}
              required
              minLength={10}
              placeholder="Escreva sua mensagem..."
              value={contactMessage}
              onChange={(e) => setContactMessage(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] cursor-pointer"
            >
              Enviar Mensagem
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (mode === 'faq') {
    const visibleFaq = faqCategory
      ? siteConfig.faqItems.filter((f) => f.category === faqCategory)
      : siteConfig.faqItems;

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-2">Dúvidas</p>
        <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16] pb-6 border-b border-[#D8CEC0]">
          Perguntas Frequentes
        </h1>

        <div className="flex flex-wrap gap-2 py-6 border-b border-[#D8CEC0]/70">
          <button
            type="button"
            onClick={() => setFaqCategory('')}
            className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
              !faqCategory ? 'bg-[#2C1E16] text-[#FAF7F2]' : 'bg-[#EFE9DE] text-[#2C1E16]'
            }`}
          >
            Todas
          </button>
          {FAQ_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFaqCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                faqCategory === cat ? 'bg-[#2C1E16] text-[#FAF7F2]' : 'bg-[#EFE9DE] text-[#2C1E16]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[#D8CEC0] pt-4">
          {visibleFaq.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#5A473C] block mb-1">
                      {item.category}
                    </span>
                    <span className="font-editorial text-xl font-semibold text-[#2C1E16]">
                      {item.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 text-sm text-[#5A473C] leading-relaxed">{item.answer}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Privacidade / Trocas / Termos
  const legalTitle =
    mode === 'privacidade'
      ? 'Política de Privacidade & LGPD'
      : mode === 'trocas-e-devolucoes'
      ? 'Política de Trocas e Devoluções'
      : 'Termos de Uso';
  const legalContent =
    mode === 'privacidade'
      ? siteConfig.privacyPolicy
      : mode === 'trocas-e-devolucoes'
      ? siteConfig.returnsPolicy
      : siteConfig.termsOfUse;

  const handleUnsubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/newsletter/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: unsubEmail }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    showToast(data.message || data.error || 'Solicitação registrada.');
    setUnsubEmail('');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="pb-6 border-b border-[#D8CEC0]">
        <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-2">
          Governança Òsétúrá
        </p>
        <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">{legalTitle}</h1>
      </div>

      <div className="text-sm text-[#5A473C] leading-relaxed whitespace-pre-line">
        {legalContent}
      </div>

      {mode === 'privacidade' && (
        <div className="space-y-6 pt-6 border-t border-[#D8CEC0]">
          <div className="border border-[#D8CEC0] bg-[#EFE9DE]/40 p-6 space-y-3">
            <h2 className="font-editorial text-2xl font-semibold">
              Descadastro de Newsletter (LGPD)
            </h2>
            <form onSubmit={handleUnsubscribe} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={unsubEmail}
                onChange={(e) => setUnsubEmail(e.target.value)}
                placeholder="E-mail para remover da lista"
                className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer"
              >
                Descadastrar E-mail
              </button>
            </form>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/minha-conta')}
            className="text-xs underline text-[#A9553B] cursor-pointer"
          >
            Gerenciar exportação ou exclusão de conta em Minha Conta
          </button>
        </div>
      )}
    </div>
  );
}
