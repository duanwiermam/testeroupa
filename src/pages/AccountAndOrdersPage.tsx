import React, { useEffect, useState } from 'react';
import {
  Download,
  LogOut,
  MapPin,
  Package,
  RefreshCw,
  Shield,
  Trash2,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { Address } from '../types/ecommerce.ts';
import { formatBRL, formatCep } from '../utils/format.ts';

interface AccountAndOrdersProps {
  mode: 'entrar' | 'minha-conta' | 'meus-pedidos' | 'rastreamento';
  onNavigate: (path: string) => void;
}

export function AccountAndOrdersPage({ mode, onNavigate }: AccountAndOrdersProps) {
  const {
    user,
    isAdmin,
    userProfile,
    orders,
    loginWithGoogle,
    logout,
    saveUserProfile,
    saveUserAddresses,
    requestOrderReturn,
    deleteAccountData,
    showToast,
  } = useStore();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [cpf, setCpf] = useState(userProfile?.cpf || '');
  const [newAddress, setNewAddress] = useState<Omit<Address, 'id'>>({
    label: 'Casa',
    cep: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
  });
  const [returnTargetId, setReturnTargetId] = useState<string | null>(null);
  const [returnType, setReturnType] = useState<'Troca' | 'Devolução'>('Troca');
  const [returnReason, setReturnReason] = useState('');
  const [trackingQuery, setTrackingQuery] = useState('');

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setCpf(userProfile.cpf || '');
    }
  }, [userProfile]);

  // /rastreamento funciona também por código de pedido / rastreio
  if (mode === 'rastreamento') {
    const matchedOrder = orders.find(
      (o) =>
        o.orderNumber.toLowerCase() === trackingQuery.trim().toLowerCase() ||
        (o.trackingCode && o.trackingCode.toLowerCase() === trackingQuery.trim().toLowerCase())
    );

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-2">Logística Òsétúrá</p>
        <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16] pb-6 border-b border-[#D8CEC0]">
          Acompanhamento de Entregas
        </h1>

        <div className="mt-8 border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-4">
          <label className="block text-xs uppercase tracking-wider text-[#5A473C]">
            Informe o número do pedido ou código de rastreamento
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              placeholder="Ex: OST-123456 ou código dos Correios"
              className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-4 py-3 text-sm font-mono"
            />
          </div>
          {!user && (
            <p className="text-xs text-[#5A473C]">
              Para consultar seus pedidos protegidos por privacidade,{' '}
              <button
                type="button"
                onClick={() => void loginWithGoogle()}
                className="underline text-[#A9553B] cursor-pointer"
              >
                entre na sua conta
              </button>
              .
            </p>
          )}
        </div>

        {matchedOrder ? (
          <div className="mt-8 border border-[#D8CEC0] bg-[#FAF7F2] p-6 space-y-5">
            <div className="flex flex-wrap justify-between gap-4 pb-4 border-b border-[#D8CEC0]">
              <div>
                <p className="text-xs font-mono text-[#5A473C]">
                  Pedido {matchedOrder.orderNumber}
                </p>
                <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                  Status atual: {matchedOrder.status}
                </h2>
              </div>
              {matchedOrder.trackingCode && (
                <div className="text-right">
                  <p className="text-xs text-[#5A473C]">Código de rastreio</p>
                  <p className="font-mono font-semibold text-sm">{matchedOrder.trackingCode}</p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs uppercase tracking-wider text-[#5A473C] font-semibold">
                Movimentações
              </h3>
              {matchedOrder.trackingEvents?.length > 0 ? (
                matchedOrder.trackingEvents.map((ev, idx) => (
                  <div key={idx} className="flex gap-4 text-sm border-b border-[#D8CEC0]/50 pb-3">
                    <Truck className="w-4 h-4 text-[#5D6B53] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-[#2C1E16]">{ev.description}</p>
                      <p className="text-xs text-[#5A473C]">
                        {ev.location} · {new Date(ev.date).toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-[#5A473C]">
                  Aguardando postagem / atualização de movimentação da transportadora.
                </p>
              )}
            </div>
          </div>
        ) : (
          user &&
          orders.length > 0 && (
            <div className="mt-8 space-y-3">
              <p className="text-xs uppercase tracking-wider text-[#5A473C]">Seus pedidos recentes</p>
              {orders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setTrackingQuery(ord.orderNumber)}
                  className="w-full text-left border border-[#D8CEC0] bg-[#FAF7F2] p-4 flex justify-between items-center hover:border-[#A9553B] cursor-pointer"
                >
                  <div>
                    <span className="font-mono text-sm font-semibold">{ord.orderNumber}</span>
                    <span className="text-xs text-[#5A473C] ml-3">{ord.status}</span>
                  </div>
                  <span className="text-xs text-[#A9553B] underline">Rastrear</span>
                </button>
              ))}
            </div>
          )
        )}
      </div>
    );
  }

  // Tela de Login / Cadastro
  if (!user || mode === 'entrar') {
    if (user && mode === 'entrar') {
      return (
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
          <h1 className="font-editorial text-4xl font-semibold">Você já está conectado</h1>
          <p className="text-sm text-[#5A473C]">{user.email}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/minha-conta')}
              className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer"
            >
              Ir para Minha Conta
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="px-6 py-3 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium cursor-pointer"
              >
                Abrir Painel Admin
              </button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="border border-[#D8CEC0] bg-[#EFE9DE]/45 p-8 sm:p-10 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-2">
              Área Exclusiva Òsétúrá
            </p>
            <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">
              Entrar ou Criar Conta
            </h1>
            <p className="text-sm text-[#5A473C] mt-3 leading-relaxed">
              Acesse com sua conta Google de forma segura. Seus favoritos, carrinho, endereços e
              histórico de pedidos serão sincronizados automaticamente.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="w-full py-3.5 px-6 bg-[#2C1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#A9553B] transition-colors cursor-pointer"
          >
            Continuar com Google
          </button>

          <p className="text-xs text-[#5A473C] leading-relaxed">
            A autenticação utiliza verificação criptográfica do Google / Firebase Auth sem armazenar
            senhas em texto simples. Ao prosseguir, você concorda com nossa{' '}
            <button
              type="button"
              onClick={() => onNavigate('/privacidade')}
              className="underline hover:text-[#2C1E16] cursor-pointer"
            >
              Política de Privacidade (LGPD)
            </button>
            .
          </p>
        </div>
      </div>
    );
  }

  // Meus Pedidos
  if (mode === 'meus-pedidos') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="pb-6 border-b border-[#D8CEC0] flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-1">
              Área do Cliente
            </p>
            <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">Meus Pedidos</h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/minha-conta')}
            className="text-xs underline underline-offset-4 text-[#5A473C] hover:text-[#2C1E16] cursor-pointer"
          >
            Voltar ao Perfil
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="py-16 text-center">
            <Package className="w-10 h-10 mx-auto text-[#5A473C] mb-3" />
            <p className="font-editorial text-2xl">Você ainda não realizou pedidos</p>
            <button
              type="button"
              onClick={() => onNavigate('/produtos')}
              className="mt-5 px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer"
            >
              Explorar Coleções
            </button>
          </div>
        ) : (
          <div className="space-y-6 pt-8">
            {orders.map((ord) => (
              <article key={ord.id} className="border border-[#D8CEC0] bg-[#EFE9DE]/30 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#D8CEC0]">
                  <div>
                    <span className="font-mono text-sm font-semibold text-[#2C1E16]">
                      Pedido {ord.orderNumber}
                    </span>
                    <span className="text-xs text-[#5A473C] ml-3">
                      {ord.paymentMethod} · {ord.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono tabular-nums font-semibold text-base">
                      {formatBRL(ord.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTrackingQuery(ord.orderNumber);
                        onNavigate('/rastreamento');
                      }}
                      className="text-xs underline text-[#A9553B] cursor-pointer"
                    >
                      Rastrear
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#D8CEC0]/60">
                  {ord.items.map((item, idx) => (
                    <div key={idx} className="py-2.5 flex justify-between text-xs">
                      <span>
                        {item.quantity}× {item.name} ({item.color} · {item.size})
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatBRL(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {ord.returnRequest ? (
                  <p className="text-xs text-[#5D6B53] font-medium">
                    {ord.returnRequest.type} solicitada ({ord.returnRequest.status}):{' '}
                    {ord.returnRequest.reason}
                  </p>
                ) : (
                  (ord.status === 'Entregue' || ord.status === 'Aguardando pagamento') && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setReturnTargetId(ord.id)}
                        className="inline-flex items-center gap-1.5 text-xs underline text-[#5A473C] hover:text-[#A9553B] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Solicitar Troca ou Devolução
                      </button>
                    </div>
                  )
                )}
              </article>
            ))}
          </div>
        )}

        {returnTargetId && (
          <div className="fixed inset-0 z-50 bg-[#2C1E16]/50 flex items-center justify-center p-4">
            <div className="bg-[#FAF7F2] border border-[#D8CEC0] max-w-md w-full p-6 space-y-4">
              <h2 className="font-editorial text-2xl font-semibold">
                Solicitar Troca ou Devolução
              </h2>
              <div>
                <label className="block text-xs text-[#5A473C] mb-1">Tipo</label>
                <select
                  value={returnType}
                  onChange={(e) => setReturnType(e.target.value as 'Troca' | 'Devolução')}
                  className="w-full border border-[#D8CEC0] bg-white px-3 py-2 text-sm"
                >
                  <option value="Troca">Troca de tamanho/cor</option>
                  <option value="Devolução">Devolução / Reembolso</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#5A473C] mb-1">Motivo</label>
                <textarea
                  rows={3}
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Descreva o motivo..."
                  className="w-full border border-[#D8CEC0] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReturnTargetId(null)}
                  className="px-4 py-2 border border-[#D8CEC0] text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!returnReason.trim()) return;
                    await requestOrderReturn(returnTargetId, returnType, returnReason.trim());
                    setReturnTargetId(null);
                    setReturnReason('');
                  }}
                  className="px-5 py-2 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium cursor-pointer"
                >
                  Enviar Solicitação
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Minha Conta (Perfil, Endereços, LGPD)
  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = [...(userProfile?.addresses || []), { ...newAddress, id: `addr-${Date.now()}` }];
    await saveUserAddresses(list);
    setNewAddress({
      label: 'Outro',
      cep: '',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
    });
  };

  const handleExportLgpd = async () => {
    try {
      await authFetch('/api/lgpd/request', {
        method: 'POST',
        body: JSON.stringify({ type: 'export' }),
      });
      const blob = new Blob(
        [JSON.stringify({ profile: userProfile, orders }, null, 2)],
        { type: 'application/json' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `osetura-meus-dados-lgpd.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exportação LGPD concluída.');
    } catch {
      showToast('Erro ao exportar dados.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="pb-6 border-b border-[#D8CEC0] flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-1">
            Área do Cliente
          </p>
          <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">
            Olá, {userProfile?.displayName || user.displayName}
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/meus-pedidos')}
            className="px-4 py-2.5 border border-[#2C1E16] text-xs font-medium hover:bg-[#EFE9DE] cursor-pointer"
          >
            Meus Pedidos ({orders.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="px-4 py-2.5 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium cursor-pointer"
            >
              Painel Administrativo
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2.5 border border-[#D8CEC0] text-xs text-[#5A473C] hover:text-[#2C1E16] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Dados cadastrais */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveUserProfile({ displayName, phone, cpf });
          }}
          className="lg:col-span-6 border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-[#2C1E16]" />
            <h2 className="font-editorial text-2xl font-semibold">Dados Pessoais</h2>
          </div>
          <div>
            <label className="block text-xs text-[#5A473C] mb-1">E-mail (verificado)</label>
            <input
              type="text"
              disabled
              value={user.email || ''}
              className="w-full border border-[#D8CEC0] bg-[#EFE9DE] px-3 py-2 text-sm text-[#5A473C]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#5A473C] mb-1">Nome completo</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#5A473C] mb-1">Telefone / WhatsApp</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5A473C] mb-1">CPF (para nota fiscal)</label>
              <input
                type="text"
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] cursor-pointer"
          >
            Salvar Alterações
          </button>
        </form>

        {/* Endereços */}
        <div className="lg:col-span-6 border border-[#D8CEC0] bg-[#EFE9DE]/35 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#2C1E16]" />
            <h2 className="font-editorial text-2xl font-semibold">Endereços de Entrega</h2>
          </div>

          <div className="space-y-2">
            {(userProfile?.addresses || []).map((addr) => (
              <div
                key={addr.id}
                className="flex items-start justify-between border border-[#D8CEC0] bg-[#FAF7F2] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#2C1E16]">{addr.label}</p>
                  <p className="text-[#5A473C]">
                    {addr.street}, {addr.number} · {addr.neighborhood} · {addr.city}/{addr.state} —{' '}
                    {addr.cep}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveUserAddresses(
                      (userProfile?.addresses || []).filter((a) => a.id !== addr.id)
                    )
                  }
                  className="text-[#5A473C] hover:text-[#A9553B] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="grid grid-cols-2 gap-3 pt-2 border-t border-[#D8CEC0]">
            <input
              type="text"
              required
              placeholder="Rótulo (ex: Casa)"
              value={newAddress.label}
              onChange={(e) => setNewAddress((a) => ({ ...a, label: e.target.value }))}
              className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="CEP"
              value={newAddress.cep}
              onChange={(e) => setNewAddress((a) => ({ ...a, cep: formatCep(e.target.value) }))}
              className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              required
              placeholder="Rua / Logradouro"
              value={newAddress.street}
              onChange={(e) => setNewAddress((a) => ({ ...a, street: e.target.value }))}
              className="col-span-2 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Número"
              value={newAddress.number}
              onChange={(e) => setNewAddress((a) => ({ ...a, number: e.target.value }))}
              className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Bairro"
              value={newAddress.neighborhood}
              onChange={(e) => setNewAddress((a) => ({ ...a, neighborhood: e.target.value }))}
              className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Cidade"
              value={newAddress.city}
              onChange={(e) => setNewAddress((a) => ({ ...a, city: e.target.value }))}
              className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              maxLength={2}
              placeholder="UF"
              value={newAddress.state}
              onChange={(e) => setNewAddress((a) => ({ ...a, state: e.target.value.toUpperCase() }))}
              className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs uppercase"
            />
            <button
              type="submit"
              className="col-span-2 py-2.5 border border-[#2C1E16] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
            >
              Adicionar Endereço
            </button>
          </form>
        </div>
      </div>

      {/* LGPD & Privacidade da Conta */}
      <section className="border border-[#D8CEC0] bg-[#EFE9DE]/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#5D6B53]" />
            <h2 className="font-editorial text-xl font-semibold">
              Privacidade & Direitos LGPD
            </h2>
          </div>
          <p className="text-xs text-[#5A473C]">
            Exporte seus dados em JSON ou solicite a exclusão integral da sua conta e preferências.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleExportLgpd()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#2C1E16] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar Dados (LGPD)
          </button>
          <button
            type="button"
            onClick={() => void deleteAccountData()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#A9553B] text-[#A9553B] text-xs font-medium hover:bg-[#A9553B] hover:text-[#FAF7F2] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir Meus Dados
          </button>
        </div>
      </section>
    </div>
  );
}
