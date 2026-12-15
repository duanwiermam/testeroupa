import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export function WhatsAppButton() {
  const { siteConfig } = useStore();
  const phone = (siteConfig.whatsappNumber || '5579991424372').replace(/\D/g, '');
  const message = encodeURIComponent('Olá! Seja bem-vindo(a) à Òsétúrá. Como podemos ajudar?');
  const href = `https://wa.me/${phone}?text=${message}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Atendimento Òsétúrá via WhatsApp"
      title="Atendimento via WhatsApp: +55 79 99142-4372"
      className="fixed bottom-5 right-5 z-30 w-12 h-12 rounded-full bg-[#5D6B53] text-[#FAF7F2] shadow-lg flex items-center justify-center hover:bg-[#2C1E16] transition-transform duration-150 hover:scale-105"
    >
      <MessageCircle className="w-5 h-5" />
    </a>
  );
}
