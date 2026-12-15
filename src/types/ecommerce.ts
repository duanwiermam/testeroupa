export type ProductCategory = 'Feminino' | 'Masculino' | 'Infantil' | 'Jovem' | 'Acessórios';

export type OrderStatus =
  | 'Aguardando pagamento'
  | 'Pagamento aprovado'
  | 'Em preparação'
  | 'Enviado'
  | 'Em trânsito'
  | 'Entregue'
  | 'Cancelado'
  | 'Reembolsado';

export type PaymentMethod =
  | 'PIX'
  | 'Cartão de Crédito'
  | 'Cartão de Débito'
  | 'Apple Pay'
  | 'Google Pay'
  | 'Mercado Pago'
  | 'PayPal';

export interface ProductVariant {
  sku: string;
  color: string;
  colorHex: string;
  size: string;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  sku: string;
  category: ProductCategory;
  subcategory: string;
  collection: string;
  style: string;
  brand: string;
  shortDescription: string;
  fullDescription: string;
  originalPrice: number;
  promoPrice?: number;
  discountPercent: number;
  fabricComposition: string;
  manufacturingInfo: string;
  washingInstructions: string;
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  variants: ProductVariant[];
  weightGrams: number;
  dimensionsCm: { height: number; width: number; length: number };
  images: string[];
  ratingAvg: number;
  ratingCount: number;
  totalStock: number;
  salesCount: number;
  isNew: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  isVintage: boolean;
  isDemo: boolean;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  ctaLabel: string;
  targetUrl: string;
  order: number;
  active: boolean;
  startAt?: string;
  endAt?: string;
  updatedAt?: unknown;
}

export interface Promotion {
  id: string;
  name: string;
  description: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  productIds: string[];
  startDate?: string;
  endDate?: string;
  maxUses: number;
  usedCount: number;
  minPurchase: number;
  active: boolean;
  createdAt?: unknown;
}

export interface Address {
  id: string;
  label: string;
  cep: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  isDefault?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  cpf?: string;
  addresses: Address[];
  lgpdConsent: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  sku: string;
  image: string;
  color: string;
  size: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  maxStock: number;
  weightGrams: number;
  dimensionsCm: { height: number; width: number; length: number };
  isDemo?: boolean;
}

export interface ShippingOption {
  id: string;
  carrier: string;
  service: string;
  price: number;
  estimatedDays: number | null;
  realTimeQuote: boolean;
  note?: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  sku: string;
  color: string;
  size: string;
  quantity: number;
  unitPrice: number;
  image: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: Address;
  shippingMethod: ShippingOption;
  items: OrderItem[];
  couponCode?: string;
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  paymentReference?: string;
  status: OrderStatus;
  trackingCode?: string;
  trackingEvents: Array<{ date: string; location: string; description: string }>;
  statusHistory: Array<{ status: OrderStatus; date: string; note?: string }>;
  returnRequest?: {
    type: 'Troca' | 'Devolução';
    reason: string;
    requestedAt: string;
    status: string;
  };
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  approved: boolean;
  createdAt?: unknown;
}

export type FaqCategory =
  | 'Prazo de entrega'
  | 'Formas de pagamento'
  | 'Trocas e devoluções'
  | 'Rastreamento'
  | 'Tamanhos e medidas'
  | 'Cuidados com as peças'
  | 'Segurança das compras'
  | 'Atendimento';

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
}

export interface SiteConfig {
  id: string;
  aboutTitle: string;
  aboutBody: string;
  editorialQuote: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  whatsappNumber: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  faqItems: FaqItem[];
  privacyPolicy: string;
  returnsPolicy: string;
  termsOfUse: string;
  updatedAt?: unknown;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  target: string;
  createdAt?: unknown;
}
