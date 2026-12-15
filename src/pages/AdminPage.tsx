import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Database,
  ImagePlus,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { IMAGE_ASSETS } from '../data/seedCatalog.ts';
import type {
  Banner,
  OrderStatus,
  Product,
  ProductCategory,
  ProductVariant,
  Promotion,
  SiteConfig,
} from '../types/ecommerce.ts';
import { computeDiscountPercent, formatBRL, slugify } from '../utils/format.ts';
import { optimizeImageToWebP } from '../utils/imageOptimizer.ts';

type AdminTab =
  | 'dashboard'
  | 'produtos'
  | 'pedidos'
  | 'clientes'
  | 'banners'
  | 'promocoes'
  | 'avaliacoes'
  | 'conteudo';

const ORDER_STATUSES: OrderStatus[] = [
  'Aguardando pagamento',
  'Pagamento aprovado',
  'Em preparação',
  'Enviado',
  'Em trânsito',
  'Entregue',
  'Cancelado',
  'Reembolsado',
];

export function AdminPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const {
    user,
    isAdmin,
    allProductsAdmin,
    allOrdersAdmin,
    allCustomersAdmin,
    banners,
    promotions,
    allReviewsAdmin,
    siteConfig,
    auditLogs,
    isCatalogSeeded,
    seedInitialCatalog,
    saveProductAdmin,
    deleteProductAdmin,
    saveBannerAdmin,
    deleteBannerAdmin,
    savePromotionAdmin,
    deletePromotionAdmin,
    updateOrderAdmin,
    moderateReviewAdmin,
    deleteReviewAdmin,
    saveSiteConfigAdmin,
    loginWithGoogle,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [integrationStatus, setIntegrationStatus] = useState<Record<string, boolean> | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Produto em edição
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newVariantColor, setNewVariantColor] = useState('Marrom Café');
  const [newVariantHex, setNewVariantHex] = useState('#3D2B20');
  const [newVariantSize, setNewVariantSize] = useState('M');
  const [newVariantStock, setNewVariantStock] = useState(5);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [dragImageIdx, setDragImageIdx] = useState<number | null>(null);

  // Banner em edição
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);

  // Promoção em edição
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null);

  // Pedido selecionado
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [eventDescDrafts, setEventDescDrafts] = useState<Record<string, string>>({});

  // SiteConfig draft
  const [configDraft, setConfigDraft] = useState<SiteConfig>(siteConfig);

  useEffect(() => {
    setConfigDraft(siteConfig);
  }, [siteConfig]);

  useEffect(() => {
    fetch('/api/integrations/status')
      .then((r) => r.json())
      .then((d) => setIntegrationStatus(d as Record<string, boolean>))
      .catch(() => setIntegrationStatus(null));
  }, []);

  const kpis = useMemo(() => {
    const paidOrders = allOrdersAdmin.filter(
      (o) => o.status !== 'Cancelado' && o.status !== 'Reembolsado'
    );
    const revenue = paidOrders.reduce((s, o) => s + o.total, 0);
    const pendingOrders = allOrdersAdmin.filter(
      (o) => o.status === 'Aguardando pagamento' || o.status === 'Em preparação'
    ).length;
    const lowStock = allProductsAdmin.filter((p) => p.totalStock <= 10).length;
    const bestSellers = [...allProductsAdmin]
      .sort((a, b) => b.salesCount - a.salesCount)
      .slice(0, 5);
    return {
      totalSales: paidOrders.reduce(
        (sum, o) => sum + o.items.reduce((q, i) => q + i.quantity, 0),
        0
      ),
      revenue,
      ordersCount: allOrdersAdmin.length,
      pendingOrders,
      productsCount: allProductsAdmin.length,
      lowStock,
      customersCount: allCustomersAdmin.length,
      bestSellers,
    };
  }, [allOrdersAdmin, allProductsAdmin, allCustomersAdmin]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <ShieldAlert className="w-10 h-10 mx-auto text-[#A9553B]" />
        <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">
          Acesso Restrito à Administração
        </h1>
        <p className="text-sm text-[#5A473C]">
          Esta área é protegida por controle de acesso baseado em função (RBAC). Faça login com a
          conta administradora verificada para gerenciar a loja Òsétúrá.
        </p>
        {!user ? (
          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer"
          >
            Entrar como Administrador
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-6 py-3 border border-[#2C1E16] text-xs font-medium cursor-pointer"
          >
            Voltar à Loja
          </button>
        )}
      </div>
    );
  }

  const startNewProduct = () => {
    const id = `prod-${Date.now()}`;
    setEditingProduct({
      id,
      slug: '',
      name: '',
      sku: `OST-${Date.now().toString().slice(-4)}`,
      category: 'Feminino',
      subcategory: 'Vestidos',
      collection: 'Solar Essencial',
      style: 'Contemporâneo Vintage',
      brand: 'Òsétúrá',
      shortDescription: '',
      fullDescription: '',
      originalPrice: 390,
      promoPrice: undefined,
      discountPercent: 0,
      fabricComposition: '100% Linho Natural',
      manufacturingInfo: 'Produção nacional em pequena escala.',
      washingInstructions: 'Lavar à mão, secar à sombra.',
      sizes: ['P', 'M', 'G'],
      colors: [{ name: 'Marrom Café', hex: '#3D2B20' }],
      variants: [
        { sku: `OST-${Date.now().toString().slice(-4)}-CAF-P`, color: 'Marrom Café', colorHex: '#3D2B20', size: 'P', stock: 5 },
        { sku: `OST-${Date.now().toString().slice(-4)}-CAF-M`, color: 'Marrom Café', colorHex: '#3D2B20', size: 'M', stock: 10 },
      ],
      weightGrams: 420,
      dimensionsCm: { height: 5, width: 28, length: 34 },
      images: [IMAGE_ASSETS.femininoLinen],
      ratingAvg: 5,
      ratingCount: 0,
      totalStock: 15,
      salesCount: 0,
      isNew: true,
      isBestSeller: false,
      isFeatured: true,
      isVintage: false,
      isDemo: false,
      published: true,
    });
  };

  const handleProductDropFiles = async (files: FileList | null) => {
    if (!files || !editingProduct) return;
    const converted: string[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const webp = await optimizeImageToWebP(file, 900, 0.76);
        converted.push(webp);
      } catch {
        showToast(`Não foi possível otimizar ${file.name}.`);
      }
    }
    if (converted.length > 0) {
      setEditingProduct({
        ...editingProduct,
        images: [...editingProduct.images, ...converted],
      });
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const totalStock = editingProduct.variants.reduce((s, v) => s + v.stock, 0);
    const colorsMap = new Map<string, string>();
    const sizesSet = new Set<string>();
    editingProduct.variants.forEach((v) => {
      colorsMap.set(v.color, v.colorHex);
      sizesSet.add(v.size);
    });
    const prepared: Product = {
      ...editingProduct,
      slug: editingProduct.slug || slugify(editingProduct.name),
      discountPercent: computeDiscountPercent(
        editingProduct.originalPrice,
        editingProduct.promoPrice
      ),
      totalStock,
      colors: Array.from(colorsMap.entries()).map(([name, hex]) => ({ name, hex })),
      sizes: Array.from(sizesSet),
    };
    await saveProductAdmin(prepared);
    setEditingProduct(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#D8CEC0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-1">
            Administração Òsétúrá · {user.email}
          </p>
          <h1 className="font-editorial text-4xl font-semibold text-[#2C1E16]">
            Painel Administrativo
          </h1>
        </div>
        {!isCatalogSeeded && (
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await seedInitialCatalog();
              } finally {
                setSeeding(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#5D6B53] text-[#FAF7F2] text-xs font-medium hover:bg-[#2C1E16] cursor-pointer"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Persistindo catálogo...' : 'Inicializar Catálogo Demonstrativo no Firestore'}
          </button>
        )}
      </div>

      {/* Abas do Painel */}
      <div className="flex gap-2 overflow-x-auto py-4 border-b border-[#D8CEC0]">
        {(
          [
            ['dashboard', 'Dashboard'],
            ['produtos', 'Produtos & Estoque'],
            ['pedidos', 'Pedidos'],
            ['clientes', 'Clientes'],
            ['banners', 'Banners'],
            ['promocoes', 'Promoções'],
            ['avaliacoes', 'Avaliações'],
            ['conteudo', 'Conteúdo & FAQ'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              tab === key
                ? 'bg-[#2C1E16] text-[#FAF7F2]'
                : 'bg-[#EFE9DE] text-[#5A473C] hover:text-[#2C1E16]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="pt-8 space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ['Faturamento', formatBRL(kpis.revenue)],
              ['Peças Vendidas', String(kpis.totalSales)],
              ['Pedidos Realizados', String(kpis.ordersCount)],
              ['Pedidos Pendentes', String(kpis.pendingOrders)],
              ['Produtos Cadastrados', String(kpis.productsCount)],
              ['Estoque Baixo (<=10)', String(kpis.lowStock)],
              ['Clientes Cadastrados', String(kpis.customersCount)],
              ['Avaliações Pendentes', String(allReviewsAdmin.filter((r) => !r.approved).length)],
            ].map(([label, val]) => (
              <div key={label} className="border border-[#D8CEC0] bg-[#EFE9DE]/40 p-5">
                <p className="text-xs uppercase tracking-wider text-[#5A473C]">{label}</p>
                <p className="font-mono tabular-nums text-2xl font-semibold text-[#2C1E16] mt-2">
                  {val}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="border border-[#D8CEC0] p-6">
              <h2 className="font-editorial text-2xl font-semibold mb-4">Produtos Mais Vendidos</h2>
              <div className="divide-y divide-[#D8CEC0] text-sm">
                {kpis.bestSellers.map((p) => (
                  <div key={p.id} className="py-2.5 flex justify-between">
                    <span className="truncate pr-4">{p.name}</span>
                    <span className="font-mono tabular-nums text-[#5A473C]">
                      {p.salesCount} un.
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-[#D8CEC0] p-6 space-y-3">
              <h2 className="font-editorial text-2xl font-semibold">
                Status de Credenciais Externas (.env)
              </h2>
              <p className="text-xs text-[#5A473C]">
                Configure as variáveis de ambiente no painel Secrets / servidor conforme `.env.example`
                para habilitar cobranças e cotações em produção.
              </p>
              {integrationStatus && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2">
                  {[
                    ['Mercado Pago', integrationStatus.mercadopagoConfigured],
                    ['PayPal', integrationStatus.paypalConfigured],
                    ['Frete Melhor Envio', integrationStatus.shippingConfigured],
                    ['Webhook HMAC Secret', integrationStatus.webhookSecretConfigured],
                    ['E-mail Marketing', integrationStatus.emailMarketingConfigured],
                  ].map(([name, ok]) => (
                    <div
                      key={String(name)}
                      className="border border-[#D8CEC0] px-3 py-2 flex justify-between"
                    >
                      <span>{name}</span>
                      <span className={ok ? 'text-[#5D6B53] font-medium' : 'text-[#A9553B]'}>
                        {ok ? 'Configurado' : 'Pendente'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Registro de Auditoria */}
          <div className="border border-[#D8CEC0] p-6">
            <h2 className="font-editorial text-2xl font-semibold mb-3">
              Registro de Eventos Administrativos
            </h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#5A473C]">Nenhuma ação registrada nesta sessão ainda.</p>
            ) : (
              <div className="divide-y divide-[#D8CEC0] text-xs">
                {auditLogs.slice(0, 12).map((log) => (
                  <div key={log.id} className="py-2 flex justify-between gap-4">
                    <span>
                      <strong>{log.actorEmail}</strong> · {log.action} ({log.target})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRODUTOS & GALERIA & ESTOQUE */}
      {tab === 'produtos' && (
        <div className="pt-8 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-editorial text-2xl font-semibold">
              Gerenciamento de Produtos ({allProductsAdmin.length})
            </h2>
            <button
              type="button"
              onClick={startNewProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo Produto
            </button>
          </div>

          {editingProduct && (
            <form
              onSubmit={handleSaveProduct}
              className="border border-[#2C1E16] bg-[#EFE9DE]/45 p-6 space-y-6"
            >
              <div className="flex justify-between items-center pb-3 border-b border-[#D8CEC0]">
                <h3 className="font-editorial text-2xl font-semibold">
                  {editingProduct.name ? `Editando: ${editingProduct.name}` : 'Cadastrar Novo Produto'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="text-xs underline cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block mb-1 text-[#5A473C]">Nome do Produto</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name: e.target.value })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[#5A473C]">SKU</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.sku}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, sku: e.target.value })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[#5A473C]">Categoria</label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as ProductCategory,
                      })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
                  >
                    {['Feminino', 'Masculino', 'Infantil', 'Jovem', 'Acessórios'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block mb-1 text-[#5A473C]">Subcategoria</label>
                  <input
                    type="text"
                    value={editingProduct.subcategory}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, subcategory: e.target.value })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[#5A473C]">Preço Original (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editingProduct.originalPrice}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        originalPrice: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[#5A473C]">Preço Promocional (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingProduct.promoPrice ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        promoPrice: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block mb-1 text-[#5A473C]">Descrição Curta</label>
                  <input
                    type="text"
                    value={editingProduct.shortDescription}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[#5A473C]">Composição do Tecido</label>
                  <input
                    type="text"
                    value={editingProduct.fabricComposition}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, fabricComposition: e.target.value })
                    }
                    className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
                  />
                </div>
              </div>

              {/* Galeria de Imagens com Drag-and-Drop + Conversão WebP */}
              <div className="border-t border-[#D8CEC0] pt-4 space-y-3">
                <p className="text-xs uppercase tracking-wider text-[#5A473C] font-semibold">
                  Galeria de Imagens (arraste para reordenar · primeira imagem = principal)
                </p>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleProductDropFiles(e.dataTransfer.files);
                  }}
                  className="border border-dashed border-[#5A473C] bg-[#FAF7F2] p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2 text-[#5A473C]">
                    <ImagePlus className="w-4 h-4" />
                    <span>Arraste múltiplas imagens (otimização automática para WebP) ou selecione arquivos:</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handleProductDropFiles(e.target.files)}
                    className="text-xs"
                  />
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="Ou adicione URL de imagem (WebP/AVIF/JPG)..."
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newImageUrl.trim()) return;
                      setEditingProduct({
                        ...editingProduct,
                        images: [...editingProduct.images, newImageUrl.trim()],
                      });
                      setNewImageUrl('');
                    }}
                    className="px-4 py-2 border border-[#2C1E16] text-xs cursor-pointer"
                  >
                    Adicionar URL
                  </button>
                </div>

                <div className="flex flex-wrap gap-3">
                  {editingProduct.images.map((img, idx) => (
                    <div
                      key={`${idx}-${img.slice(0, 24)}`}
                      draggable
                      onDragStart={() => setDragImageIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragImageIdx === null || dragImageIdx === idx) return;
                        const copy = [...editingProduct.images];
                        const [moved] = copy.splice(dragImageIdx, 1);
                        copy.splice(idx, 0, moved);
                        setEditingProduct({ ...editingProduct, images: copy });
                        setDragImageIdx(null);
                      }}
                      className="w-28 border border-[#D8CEC0] bg-[#FAF7F2] p-1.5 space-y-1 cursor-move"
                    >
                      <img src={img} alt="" className="w-full h-20 object-cover" />
                      <div className="flex justify-between items-center text-[10px]">
                        <span>{idx === 0 ? 'Principal' : `#${idx + 1}`}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              images: editingProduct.images.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-[#A9553B] cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Variações independentes Cor × Tamanho */}
              <div className="border-t border-[#D8CEC0] pt-4 space-y-3">
                <p className="text-xs uppercase tracking-wider text-[#5A473C] font-semibold">
                  Estoque Independente por Cor e Tamanho
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  <input
                    type="text"
                    value={newVariantColor}
                    onChange={(e) => setNewVariantColor(e.target.value)}
                    placeholder="Cor"
                    className="border border-[#D8CEC0] bg-[#FAF7F2] px-2.5 py-1.5 w-32"
                  />
                  <input
                    type="color"
                    value={newVariantHex}
                    onChange={(e) => setNewVariantHex(e.target.value)}
                    className="border border-[#D8CEC0] bg-[#FAF7F2] h-8 w-10"
                  />
                  <input
                    type="text"
                    value={newVariantSize}
                    onChange={(e) => setNewVariantSize(e.target.value)}
                    placeholder="Tam."
                    className="border border-[#D8CEC0] bg-[#FAF7F2] px-2.5 py-1.5 w-20"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newVariantStock}
                    onChange={(e) => setNewVariantStock(Number(e.target.value))}
                    className="border border-[#D8CEC0] bg-[#FAF7F2] px-2.5 py-1.5 w-20 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const vSku = `${editingProduct.sku}-${slugify(newVariantColor).slice(0, 3).toUpperCase()}-${newVariantSize.toUpperCase()}`;
                      const v: ProductVariant = {
                        sku: vSku,
                        color: newVariantColor,
                        colorHex: newVariantHex,
                        size: newVariantSize,
                        stock: newVariantStock,
                      };
                      setEditingProduct({
                        ...editingProduct,
                        variants: [...editingProduct.variants, v],
                      });
                    }}
                    className="px-3 py-1.5 border border-[#2C1E16] cursor-pointer"
                  >
                    + Variação
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                  {editingProduct.variants.map((v, i) => (
                    <div
                      key={`${v.sku}-${i}`}
                      className="flex items-center justify-between border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
                    >
                      <span>
                        {v.color} · {v.size}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => {
                            const updated = editingProduct.variants.map((item, idx) =>
                              idx === i ? { ...item, stock: Number(e.target.value) } : item
                            );
                            setEditingProduct({ ...editingProduct, variants: updated });
                          }}
                          className="w-16 border border-[#D8CEC0] px-2 py-0.5 font-mono text-right"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              variants: editingProduct.variants.filter((_, idx) => idx !== i),
                            })
                          }
                          className="text-[#A9553B] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.published}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, published: e.target.checked })
                    }
                  />
                  Publicado na loja
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.isNew}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isNew: e.target.checked })
                    }
                  />
                  Novidade
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.isDemo}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isDemo: e.target.checked })
                    }
                  />
                  Item demonstrativo
                </label>
              </div>

              <button
                type="submit"
                className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] cursor-pointer"
              >
                Salvar Produto no Firestore
              </button>
            </form>
          )}

          <div className="overflow-x-auto border border-[#D8CEC0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFE9DE] border-b border-[#D8CEC0] text-[#5A473C] uppercase">
                <tr>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Produto</th>
                  <th className="p-3">Categoria</th>
                  <th className="p-3 text-right">Preço</th>
                  <th className="p-3 text-right">Estoque</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8CEC0]">
                {allProductsAdmin.map((p) => (
                  <tr key={p.id} className="hover:bg-[#EFE9DE]/30">
                    <td className="p-3 font-mono">{p.sku}</td>
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3">{p.category}</td>
                    <td className="p-3 text-right font-mono tabular-nums">
                      {formatBRL(p.promoPrice || p.originalPrice)}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums">
                      {p.totalStock <= 10 && (
                        <AlertTriangle className="w-3.5 h-3.5 inline text-[#A9553B] mr-1" />
                      )}
                      {p.totalStock}
                    </td>
                    <td className="p-3">{p.published ? 'Publicado' : 'Oculto'}</td>
                    <td className="p-3 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(p)}
                        className="underline hover:text-[#A9553B] cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            ...p,
                            id: `prod-${Date.now()}`,
                            sku: `${p.sku}-COPIA`,
                            name: `${p.name} (Cópia)`,
                            slug: `${p.slug}-copia`,
                          })
                        }
                        className="underline hover:text-[#A9553B] cursor-pointer"
                      >
                        Duplicar
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteProductAdmin(p.id)}
                        className="underline text-[#A9553B] cursor-pointer"
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PEDIDOS */}
      {tab === 'pedidos' && (
        <div className="pt-8 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold">
            Pedidos ({allOrdersAdmin.length})
          </h2>
          {allOrdersAdmin.length === 0 ? (
            <div className="border border-[#D8CEC0] p-8 text-center text-sm text-[#5A473C]">
              <Package className="w-8 h-8 mx-auto mb-2" />
              Nenhum pedido realizado até o momento.
            </div>
          ) : (
            allOrdersAdmin.map((ord) => (
              <div key={ord.id} className="border border-[#D8CEC0] bg-[#EFE9DE]/30 p-5 space-y-3 text-xs">
                <div className="flex flex-wrap justify-between gap-3 pb-3 border-b border-[#D8CEC0]">
                  <div>
                    <span className="font-mono font-semibold text-sm">{ord.orderNumber}</span>
                    <span className="ml-3 text-[#5A473C]">
                      {ord.customerName} ({ord.customerEmail})
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-sm">{formatBRL(ord.total)}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block mb-1 text-[#5A473C]">Status do Pedido</label>
                    <select
                      value={ord.status}
                      onChange={(e) =>
                        void updateOrderAdmin(ord.id, { status: e.target.value as OrderStatus })
                      }
                      className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-2.5 py-2"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-[#5A473C]">Código de Rastreamento</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={trackingDrafts[ord.id] ?? ord.trackingCode ?? ''}
                        onChange={(e) =>
                          setTrackingDrafts((d) => ({ ...d, [ord.id]: e.target.value }))
                        }
                        placeholder="BR123456789"
                        className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-2.5 py-2 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void updateOrderAdmin(ord.id, {
                            trackingCode: trackingDrafts[ord.id] ?? ord.trackingCode ?? '',
                          })
                        }
                        className="px-3 border border-[#2C1E16] bg-[#FAF7F2] cursor-pointer"
                      >
                        Salvar
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block mb-1 text-[#5A473C]">Adicionar Movimentação</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={eventDescDrafts[ord.id] || ''}
                        onChange={(e) =>
                          setEventDescDrafts((d) => ({ ...d, [ord.id]: e.target.value }))
                        }
                        placeholder="Ex: Objeto em trânsito para destino"
                        className="flex-1 border border-[#D8CEC0] bg-[#FAF7F2] px-2.5 py-2"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const desc = eventDescDrafts[ord.id]?.trim();
                          if (!desc) return;
                          void updateOrderAdmin(ord.id, {
                            trackingEvent: {
                              date: new Date().toISOString(),
                              location: 'Centro de Distribuição Òsétúrá',
                              description: desc,
                            },
                          });
                          setEventDescDrafts((d) => ({ ...d, [ord.id]: '' }));
                        }}
                        className="px-3 bg-[#2C1E16] text-[#FAF7F2] cursor-pointer"
                      >
                        Registrar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CLIENTES */}
      {tab === 'clientes' && (
        <div className="pt-8 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold">
            Clientes Cadastrados ({allCustomersAdmin.length})
          </h2>
          <div className="overflow-x-auto border border-[#D8CEC0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFE9DE] border-b border-[#D8CEC0] text-[#5A473C] uppercase">
                <tr>
                  <th className="p-3">Nome</th>
                  <th className="p-3">E-mail</th>
                  <th className="p-3">Telefone</th>
                  <th className="p-3">LGPD</th>
                  <th className="p-3 text-right">Pedidos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8CEC0]">
                {allCustomersAdmin.map((c) => {
                  const count = allOrdersAdmin.filter((o) => o.userId === c.uid).length;
                  return (
                    <tr key={c.uid}>
                      <td className="p-3 font-medium">{c.displayName}</td>
                      <td className="p-3">{c.email}</td>
                      <td className="p-3">{c.phone || '—'}</td>
                      <td className="p-3">{c.lgpdConsent ? 'Consentido' : 'Pendente'}</td>
                      <td className="p-3 text-right font-mono">{count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BANNERS */}
      {tab === 'banners' && (
        <div className="pt-8 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-editorial text-2xl font-semibold">
              Banners da Homepage (até 5 ativos)
            </h2>
            <button
              type="button"
              onClick={() =>
                setEditingBanner({
                  id: `banner-${Date.now()}`,
                  title: '',
                  subtitle: '',
                  description: '',
                  imageUrl: IMAGE_ASSETS.heroEditorial,
                  ctaLabel: 'Ver Coleção',
                  targetUrl: '/produtos',
                  order: banners.length + 1,
                  active: true,
                })
              }
              className="px-4 py-2 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium cursor-pointer"
            >
              + Novo Banner
            </button>
          </div>

          {editingBanner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveBannerAdmin(editingBanner);
                setEditingBanner(null);
              }}
              className="border border-[#2C1E16] bg-[#EFE9DE]/40 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Título"
                value={editingBanner.title}
                onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <input
                type="text"
                placeholder="Subtítulo"
                value={editingBanner.subtitle}
                onChange={(e) => setEditingBanner({ ...editingBanner, subtitle: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="URL da Imagem"
                value={editingBanner.imageUrl}
                onChange={(e) => setEditingBanner({ ...editingBanner, imageUrl: e.target.value })}
                className="sm:col-span-2 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="Texto do Botão (CTA)"
                value={editingBanner.ctaLabel}
                onChange={(e) => setEditingBanner({ ...editingBanner, ctaLabel: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="Link de Destino (ex: /produtos)"
                value={editingBanner.targetUrl}
                onChange={(e) => setEditingBanner({ ...editingBanner, targetUrl: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <input
                type="date"
                value={editingBanner.startAt || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, startAt: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <input
                type="date"
                value={editingBanner.endAt || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, endAt: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <textarea
                rows={2}
                placeholder="Descrição"
                value={editingBanner.description}
                onChange={(e) => setEditingBanner({ ...editingBanner, description: e.target.value })}
                className="sm:col-span-2 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingBanner.active}
                  onChange={(e) => setEditingBanner({ ...editingBanner, active: e.target.checked })}
                />
                Banner ativo
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBanner(null)}
                  className="px-4 py-2 border border-[#D8CEC0] cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 bg-[#2C1E16] text-[#FAF7F2] cursor-pointer">
                  Salvar Banner
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {[...banners]
              .sort((a, b) => a.order - b.order)
              .map((b) => (
                <div
                  key={b.id}
                  className="border border-[#D8CEC0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-4">
                    <img src={b.imageUrl} alt="" className="w-24 h-14 object-cover bg-[#EFE9DE]" />
                    <div>
                      <p className="font-semibold text-sm">{b.title}</p>
                      <p className="text-[#5A473C]">
                        Ordem #{b.order} · {b.active ? 'Ativo' : 'Inativo'} · {b.targetUrl}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void saveBannerAdmin({ ...b, order: Math.max(1, b.order - 1) })}
                      className="p-1.5 border border-[#D8CEC0] cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveBannerAdmin({ ...b, order: b.order + 1 })}
                      className="p-1.5 border border-[#D8CEC0] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingBanner(b)}
                      className="underline px-2 cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteBannerAdmin(b.id)}
                      className="underline text-[#A9553B] cursor-pointer"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* PROMOÇÕES */}
      {tab === 'promocoes' && (
        <div className="pt-8 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-editorial text-2xl font-semibold">Campanhas & Cupons</h2>
            <button
              type="button"
              onClick={() =>
                setEditingPromo({
                  id: `promo-${Date.now()}`,
                  name: '',
                  description: '',
                  code: '',
                  discountType: 'percent',
                  discountValue: 10,
                  productIds: [],
                  maxUses: 100,
                  usedCount: 0,
                  minPurchase: 200,
                  active: true,
                })
              }
              className="px-4 py-2 bg-[#A9553B] text-[#FAF7F2] text-xs font-medium cursor-pointer"
            >
              + Nova Campanha
            </button>
          </div>

          {editingPromo && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await savePromotionAdmin({
                  ...editingPromo,
                  code: editingPromo.code.toUpperCase(),
                });
                setEditingPromo(null);
              }}
              className="border border-[#2C1E16] bg-[#EFE9DE]/40 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Nome da Campanha"
                value={editingPromo.name}
                onChange={(e) => setEditingPromo({ ...editingPromo, name: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="Código (ex: OSETURA15)"
                value={editingPromo.code}
                onChange={(e) => setEditingPromo({ ...editingPromo, code: e.target.value })}
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono uppercase"
              />
              <select
                value={editingPromo.discountType}
                onChange={(e) =>
                  setEditingPromo({
                    ...editingPromo,
                    discountType: e.target.value as 'percent' | 'fixed',
                  })
                }
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              >
                <option value="percent">Percentual (%)</option>
                <option value="fixed">Valor Fixo (R$)</option>
              </select>
              <input
                type="number"
                required
                placeholder="Desconto"
                value={editingPromo.discountValue}
                onChange={(e) =>
                  setEditingPromo({ ...editingPromo, discountValue: Number(e.target.value) })
                }
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono"
              />
              <input
                type="number"
                placeholder="Valor mínimo (R$)"
                value={editingPromo.minPurchase}
                onChange={(e) =>
                  setEditingPromo({ ...editingPromo, minPurchase: Number(e.target.value) })
                }
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono"
              />
              <input
                type="number"
                placeholder="Limite de usos"
                value={editingPromo.maxUses}
                onChange={(e) =>
                  setEditingPromo({ ...editingPromo, maxUses: Number(e.target.value) })
                }
                className="border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono"
              />
              <input
                type="text"
                placeholder="Descrição"
                value={editingPromo.description}
                onChange={(e) => setEditingPromo({ ...editingPromo, description: e.target.value })}
                className="sm:col-span-3 border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingPromo.active}
                  onChange={(e) => setEditingPromo({ ...editingPromo, active: e.target.checked })}
                />
                Campanha ativa
              </label>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPromo(null)}
                  className="px-4 py-2 border border-[#D8CEC0] cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 bg-[#2C1E16] text-[#FAF7F2] cursor-pointer">
                  Salvar Campanha
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {promotions.map((pr) => (
              <div key={pr.id} className="border border-[#D8CEC0] p-5 text-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-mono font-semibold text-sm flex items-center gap-1.5">
                    {pr.code}
                    <Copy className="w-3 h-3 text-[#5A473C]" />
                  </span>
                  <span className={pr.active ? 'text-[#5D6B53]' : 'text-[#A9553B]'}>
                    {pr.active ? 'Ativa' : 'Inativa'}
                  </span>
                </div>
                <p className="font-semibold text-sm">{pr.name}</p>
                <p className="text-[#5A473C]">{pr.description}</p>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPromo(pr)}
                    className="underline cursor-pointer"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void deletePromotionAdmin(pr.id)}
                    className="underline text-[#A9553B] cursor-pointer"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AVALIAÇÕES */}
      {tab === 'avaliacoes' && (
        <div className="pt-8 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold">Moderação de Avaliações</h2>
          {allReviewsAdmin.length === 0 ? (
            <p className="text-sm text-[#5A473C]">Nenhuma avaliação enviada para moderação.</p>
          ) : (
            allReviewsAdmin.map((r) => (
              <div key={r.id} className="border border-[#D8CEC0] p-4 flex justify-between gap-4 text-xs">
                <div>
                  <p className="font-semibold">
                    {r.authorName} · Nota {r.rating}/5 ·{' '}
                    {r.approved ? 'Aprovada' : 'Aguardando aprovação'}
                  </p>
                  <p className="text-[#5A473C] mt-1">{r.comment}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void moderateReviewAdmin(r.id, !r.approved)}
                    className="px-3 py-1.5 border border-[#2C1E16] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {r.approved ? 'Ocultar' : 'Aprovar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteReviewAdmin(r.id)}
                    className="px-3 py-1.5 text-[#A9553B] underline cursor-pointer"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CONTEÚDO INSTITUCIONAL, REDES E FAQ */}
      {tab === 'conteudo' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveSiteConfigAdmin(configDraft);
          }}
          className="pt-8 space-y-5 max-w-4xl text-xs"
        >
          <h2 className="font-editorial text-2xl font-semibold">
            Gerenciamento de Conteúdo Institucional & Redes Sociais
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1 text-[#5A473C]">Título Institucional (Sobre)</label>
              <input
                type="text"
                value={configDraft.aboutTitle}
                onChange={(e) => setConfigDraft({ ...configDraft, aboutTitle: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
            </div>
            <div>
              <label className="block mb-1 text-[#5A473C]">Citação Editorial</label>
              <input
                type="text"
                value={configDraft.editorialQuote}
                onChange={(e) => setConfigDraft({ ...configDraft, editorialQuote: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block mb-1 text-[#5A473C]">Texto Institucional</label>
            <textarea
              rows={4}
              value={configDraft.aboutBody}
              onChange={(e) => setConfigDraft({ ...configDraft, aboutBody: e.target.value })}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block mb-1 text-[#5A473C]">Instagram URL</label>
              <input
                type="url"
                value={configDraft.instagramUrl}
                onChange={(e) => setConfigDraft({ ...configDraft, instagramUrl: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
            </div>
            <div>
              <label className="block mb-1 text-[#5A473C]">Facebook URL</label>
              <input
                type="url"
                value={configDraft.facebookUrl}
                onChange={(e) => setConfigDraft({ ...configDraft, facebookUrl: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
            </div>
            <div>
              <label className="block mb-1 text-[#5A473C]">TikTok URL</label>
              <input
                type="url"
                value={configDraft.tiktokUrl}
                onChange={(e) => setConfigDraft({ ...configDraft, tiktokUrl: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block mb-1 text-[#5A473C]">E-mail de Contato</label>
              <input
                type="email"
                value={configDraft.contactEmail}
                onChange={(e) => setConfigDraft({ ...configDraft, contactEmail: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
            </div>
            <div>
              <label className="block mb-1 text-[#5A473C]">WhatsApp (somente dígitos)</label>
              <input
                type="text"
                value={configDraft.whatsappNumber}
                onChange={(e) => setConfigDraft({ ...configDraft, whatsappNumber: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block mb-1 text-[#5A473C]">Endereço</label>
              <input
                type="text"
                value={configDraft.contactAddress}
                onChange={(e) => setConfigDraft({ ...configDraft, contactAddress: e.target.value })}
                className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block mb-1 text-[#5A473C]">Política de Privacidade (LGPD)</label>
            <textarea
              rows={3}
              value={configDraft.privacyPolicy}
              onChange={(e) => setConfigDraft({ ...configDraft, privacyPolicy: e.target.value })}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-[#5A473C]">Política de Trocas e Devoluções</label>
            <textarea
              rows={3}
              value={configDraft.returnsPolicy}
              onChange={(e) => setConfigDraft({ ...configDraft, returnsPolicy: e.target.value })}
              className="w-full border border-[#D8CEC0] bg-[#FAF7F2] px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#A9553B] cursor-pointer"
          >
            Publicar Conteúdo Atualizado
          </button>
        </form>
      )}
    </div>
  );
}
