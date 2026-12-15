import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  INITIAL_BANNERS,
  INITIAL_PRODUCTS,
  INITIAL_PROMOTIONS,
  INITIAL_SITE_CONFIG,
} from '../data/seedCatalog.ts';
import {
  auth,
  db,
  handleFirestoreError,
  logOut,
  OperationType,
  signInWithGoogle,
  testConnection,
} from '../lib/firebase.ts';
import type {
  Address,
  AdminAuditLog,
  Banner,
  CartItem,
  Order,
  OrderStatus,
  Product,
  Promotion,
  Review,
  SiteConfig,
  UserProfile,
} from '../types/ecommerce.ts';
import { effectivePrice } from '../utils/format.ts';

interface StoreContextValue {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  products: Product[];
  allProductsAdmin: Product[];
  banners: Banner[];
  promotions: Promotion[];
  siteConfig: SiteConfig;
  cart: CartItem[];
  cartCount: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  favorites: string[];
  appliedCoupon: Promotion | null;
  couponError: string | null;
  searchHistory: string[];
  orders: Order[];
  allOrdersAdmin: Order[];
  allCustomersAdmin: UserProfile[];
  reviews: Review[];
  allReviewsAdmin: Review[];
  auditLogs: AdminAuditLog[];
  isCatalogSeeded: boolean;
  loadingStore: boolean;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (product: Product, color: string, size: string, qty?: number) => boolean;
  updateCartQty: (sku: string, qty: number) => void;
  removeFromCart: (sku: string) => void;
  clearCart: () => Promise<void>;
  applyCouponCode: (code: string) => boolean;
  removeCoupon: () => void;
  toggleFavorite: (productId: string) => Promise<void>;
  addSearchHistory: (term: string) => void;
  clearSearchHistory: () => void;
  saveUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  saveUserAddresses: (addresses: Address[]) => Promise<void>;
  createOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Order>;
  requestOrderReturn: (orderId: string, type: 'Troca' | 'Devolução', reason: string) => Promise<void>;
  submitReview: (productId: string, rating: number, comment: string) => Promise<void>;
  seedInitialCatalog: () => Promise<void>;
  saveProductAdmin: (product: Product) => Promise<void>;
  deleteProductAdmin: (productId: string) => Promise<void>;
  saveBannerAdmin: (banner: Banner) => Promise<void>;
  deleteBannerAdmin: (bannerId: string) => Promise<void>;
  savePromotionAdmin: (promo: Promotion) => Promise<void>;
  deletePromotionAdmin: (promoId: string) => Promise<void>;
  updateOrderAdmin: (
    orderId: string,
    patch: {
      status?: OrderStatus;
      paymentStatus?: string;
      trackingCode?: string;
      trackingEvent?: { date: string; location: string; description: string };
      note?: string;
    }
  ) => Promise<void>;
  moderateReviewAdmin: (reviewId: string, approved: boolean) => Promise<void>;
  deleteReviewAdmin: (reviewId: string) => Promise<void>;
  saveSiteConfigAdmin: (config: SiteConfig) => Promise<void>;
  subscribeNewsletter: (email: string) => Promise<void>;
  refreshPublicData: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
  deleteAccountData: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_LS_KEY = 'osetura_cart_v1';
const FAV_LS_KEY = 'osetura_fav_v1';
const SEARCH_LS_KEY = 'osetura_search_v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [allProductsAdmin, setAllProductsAdmin] = useState<Product[]>(INITIAL_PRODUCTS);
  const [banners, setBanners] = useState<Banner[]>(INITIAL_BANNERS);
  const [promotions, setPromotions] = useState<Promotion[]>(INITIAL_PROMOTIONS);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(INITIAL_SITE_CONFIG);
  const [isCatalogSeeded, setIsCatalogSeeded] = useState(false);
  const [loadingStore, setLoadingStore] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_LS_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_LS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SEARCH_LS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Promotion | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrdersAdmin, setAllOrdersAdmin] = useState<Order[]>([]);
  const [allCustomersAdmin, setAllCustomersAdmin] = useState<UserProfile[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [allReviewsAdmin, setAllReviewsAdmin] = useState<Review[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  // Startup connection check
  useEffect(() => {
    void testConnection();
  }, []);

  const refreshPublicData = useCallback(async () => {
    setLoadingStore(true);
    try {
      const [prodSnap, bannerSnap, promoSnap, siteSnap, revSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), where('published', '==', true), limit(80))),
        getDocs(query(collection(db, 'banners'), orderBy('order', 'asc'), limit(10))),
        getDocs(query(collection(db, 'promotions'), where('active', '==', true), limit(30))),
        getDoc(doc(db, 'siteConfig', 'main')),
        getDocs(query(collection(db, 'reviews'), where('approved', '==', true), limit(100))),
      ]);

      if (!prodSnap.empty) {
        const loadedProds = prodSnap.docs.map((d) => d.data() as Product);
        setProducts(loadedProds);
        setIsCatalogSeeded(true);
      } else {
        setProducts(INITIAL_PRODUCTS);
        setIsCatalogSeeded(false);
      }

      if (!bannerSnap.empty) {
        setBanners(bannerSnap.docs.map((d) => d.data() as Banner));
      } else {
        setBanners(INITIAL_BANNERS);
      }

      if (!promoSnap.empty) {
        setPromotions(promoSnap.docs.map((d) => d.data() as Promotion));
      } else {
        setPromotions(INITIAL_PROMOTIONS);
      }

      if (siteSnap.exists()) {
        setSiteConfig(siteSnap.data() as SiteConfig);
      } else {
        setSiteConfig(INITIAL_SITE_CONFIG);
      }

      setReviews(revSnap.docs.map((d) => d.data() as Review));
    } catch (error) {
      console.warn('Carregamento público utilizando fallback inicial:', error);
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  const refreshAdminData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [prodsSnap, ordersSnap, usersSnap, revSnap, logsSnap, promosSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(100))),
        getDocs(query(collection(db, 'orders'), limit(100))),
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'reviews'), limit(100))),
        getDocs(query(collection(db, 'auditLogs'), limit(60))),
        getDocs(query(collection(db, 'promotions'), limit(40))),
      ]);
      if (!prodsSnap.empty) {
        setAllProductsAdmin(prodsSnap.docs.map((d) => d.data() as Product));
      }
      setAllOrdersAdmin(ordersSnap.docs.map((d) => d.data() as Order));
      setAllCustomersAdmin(usersSnap.docs.map((d) => d.data() as UserProfile));
      setAllReviewsAdmin(revSnap.docs.map((d) => d.data() as Review));
      setAuditLogs(logsSnap.docs.map((d) => d.data() as AdminAuditLog));
      if (!promosSnap.empty) {
        setPromotions(promosSnap.docs.map((d) => d.data() as Promotion));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin-collections');
    }
  }, [isAdmin]);

  // Auth listener & user state sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setIsAdmin(false);
        setUserProfile(null);
        setOrders([]);
        setAuthReady(true);
        return;
      }

      let adminFlag =
        firebaseUser.email === ADMIN_EMAIL && firebaseUser.emailVerified === true;
      if (!adminFlag) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
          adminFlag = adminDoc.exists();
        } catch {
          adminFlag = false;
        }
      }
      setIsAdmin(adminFlag);

      try {
        // Ensure UserProfile exists
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || 'Cliente Òsétúrá',
            phone: '',
            cpf: '',
            addresses: [],
            lgpdConsent: true,
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserProfile(newProfile);
        } else {
          setUserProfile(userSnap.data() as UserProfile);
        }

        // Sync Cart with Firestore
        const cartRef = doc(db, 'carts', firebaseUser.uid);
        const cartSnap = await getDoc(cartRef);
        if (cartSnap.exists()) {
          const remoteItems = (cartSnap.data().items as CartItem[]) || [];
          setCart((localItems) => {
            const merged = [...remoteItems];
            for (const li of localItems) {
              const existingIdx = merged.findIndex((m) => m.sku === li.sku);
              if (existingIdx >= 0) {
                merged[existingIdx] = {
                  ...merged[existingIdx],
                  quantity: Math.min(merged[existingIdx].maxStock, merged[existingIdx].quantity + li.quantity),
                };
              } else {
                merged.push(li);
              }
            }
            return merged;
          });
        }

        // Sync Favorites
        const favRef = doc(db, 'favorites', firebaseUser.uid);
        const favSnap = await getDoc(favRef);
        if (favSnap.exists()) {
          const remoteFavs = (favSnap.data().productIds as string[]) || [];
          setFavorites((localFavs) => Array.from(new Set([...remoteFavs, ...localFavs])));
        }

        // Load user orders
        const ordersSnap = await getDocs(
          query(collection(db, 'orders'), where('userId', '==', firebaseUser.uid), limit(50))
        );
        setOrders(ordersSnap.docs.map((d) => d.data() as Order));
      } catch (error) {
        console.error('Erro ao sincronizar conta:', error);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      void refreshAdminData();
    }
  }, [isAdmin, refreshAdminData]);

  // Persist cart locally and to Firestore when authenticated
  useEffect(() => {
    try {
      localStorage.setItem(CART_LS_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
    if (authReady && user && user.emailVerified) {
      const persistRemote = async () => {
        try {
          await setDoc(doc(db, 'carts', user.uid), {
            userId: user.uid,
            items: cart,
            couponCode: appliedCoupon?.code || '',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Sync cart error:', err);
        }
      };
      void persistRemote();
    }
  }, [cart, appliedCoupon, authReady, user]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_LS_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const loginWithGoogle = async () => {
    await signInWithGoogle();
    showToast('Sessão iniciada com sucesso.');
  };

  const logout = async () => {
    await logOut();
    showToast('Você saiu da sua conta.');
  };

  const addToCart = (product: Product, color: string, size: string, qty = 1): boolean => {
    const variant = product.variants.find((v) => v.color === color && v.size === size);
    if (!variant || variant.stock <= 0) {
      showToast('Esta variação encontra-se esgotada no momento.');
      return false;
    }

    const price = effectivePrice(product.originalPrice, product.promoPrice);
    let added = true;

    setCart((prev) => {
      const existing = prev.find((item) => item.sku === variant.sku);
      if (existing) {
        if (existing.quantity + qty > variant.stock) {
          added = false;
          return prev;
        }
        return prev.map((item) =>
          item.sku === variant.sku ? { ...item, quantity: item.quantity + qty } : item
        );
      }
      if (qty > variant.stock) {
        added = false;
        return prev;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          sku: variant.sku,
          image: product.images[0] || '',
          color,
          size,
          unitPrice: price,
          originalPrice: product.originalPrice,
          quantity: qty,
          maxStock: variant.stock,
          weightGrams: product.weightGrams || 400,
          dimensionsCm: product.dimensionsCm || { height: 5, width: 25, length: 32 },
          isDemo: product.isDemo,
        },
      ];
    });

    if (!added) {
      showToast(`Limite de estoque atingido para ${product.name} (${color} · ${size}).`);
      return false;
    }

    showToast(`${product.name} adicionado à sacola.`);
    setCartOpen(true);
    return true;
  };

  const updateCartQty = (sku: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.sku !== sku));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.sku === sku ? { ...item, quantity: Math.min(item.maxStock, qty) } : item
      )
    );
  };

  const removeFromCart = (sku: string) => {
    setCart((prev) => prev.filter((item) => item.sku !== sku));
  };

  const clearCart = async () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const applyCouponCode = (rawCode: string): boolean => {
    const code = rawCode.trim().toUpperCase();
    const promo = promotions.find((p) => p.code.toUpperCase() === code && p.active);
    if (!promo) {
      setCouponError('Cupom inválido ou expirado.');
      return false;
    }
    const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    if (promo.minPurchase && subtotal < promo.minPurchase) {
      setCouponError(`Compra mínima de R$ ${promo.minPurchase.toFixed(2)} para este cupom.`);
      return false;
    }
    if (promo.maxUses > 0 && promo.usedCount >= promo.maxUses) {
      setCouponError('Este cupom atingiu o limite de utilizações.');
      return false;
    }
    setAppliedCoupon(promo);
    setCouponError(null);
    showToast(`Cupom ${promo.code} aplicado.`);
    return true;
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
  };

  const toggleFavorite = async (productId: string) => {
    const next = favorites.includes(productId)
      ? favorites.filter((id) => id !== productId)
      : [...favorites, productId].slice(0, 100);
    setFavorites(next);

    if (user && user.emailVerified) {
      try {
        await setDoc(doc(db, 'favorites', user.uid), {
          userId: user.uid,
          productIds: next,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `favorites/${user.uid}`);
      }
    }
  };

  const addSearchHistory = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setSearchHistory((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem(SEARCH_LS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const clearSearchHistory = () => {
    setSearchHistory([]);
    localStorage.removeItem(SEARCH_LS_KEY);
  };

  const saveUserProfile = async (patch: Partial<UserProfile>) => {
    if (!user) throw new Error('Faça login para editar seu perfil.');
    const userRef = doc(db, 'users', user.uid);
    try {
      await updateDoc(userRef, {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, ...patch } : prev));
      showToast('Dados atualizados com sucesso.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const saveUserAddresses = async (addresses: Address[]) => {
    await saveUserProfile({ addresses });
  };

  const createOrder = async (
    orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Order> => {
    if (!user) throw new Error('Faça login para finalizar o pedido.');
    const orderId = `ord-${Date.now()}`;
    const fullOrder: Order = {
      ...orderData,
      id: orderId,
      userId: user.uid,
      status: 'Aguardando pagamento',
      paymentStatus: 'pending',
    };
    try {
      await setDoc(doc(db, 'orders', orderId), {
        ...fullOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) => [fullOrder, ...prev]);
      return fullOrder;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const requestOrderReturn = async (
    orderId: string,
    type: 'Troca' | 'Devolução',
    reason: string
  ) => {
    if (!user) throw new Error('Faça login.');
    const returnRequest = {
      type,
      reason,
      requestedAt: new Date().toISOString(),
      status: 'Solicitação recebida',
    };
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        returnRequest,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, returnRequest } : o))
      );
      showToast(`Solicitação de ${type.toLowerCase()} registrada.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const submitReview = async (productId: string, rating: number, comment: string) => {
    if (!user) throw new Error('Faça login para avaliar.');
    const hasPurchased = orders.some(
      (o) => o.items.some((i) => i.productId === productId) && o.status !== 'Cancelado'
    );
    if (!hasPurchased) {
      throw new Error('Apenas clientes com compra confirmada deste item podem publicar avaliações.');
    }
    const reviewId = `rev-${Date.now()}`;
    const newReview: Review = {
      id: reviewId,
      productId,
      userId: user.uid,
      authorName: userProfile?.displayName || user.displayName || 'Cliente Òsétúrá',
      rating,
      comment,
      verifiedPurchase: true,
      approved: false,
    };
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        ...newReview,
        createdAt: serverTimestamp(),
      });
      showToast('Avaliação enviada para moderação. Obrigado!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
    }
  };

  const logAdminAction = async (action: string, target: string) => {
    if (!user || !isAdmin) return;
    const logId = `log-${Date.now()}`;
    try {
      await setDoc(doc(db, 'auditLogs', logId), {
        id: logId,
        actorUid: user.uid,
        actorEmail: user.email || ADMIN_EMAIL,
        action,
        target,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Falha ao gravar audit log:', err);
    }
  };

  const seedInitialCatalog = async () => {
    if (!isAdmin) throw new Error('Acesso restrito ao administrador.');
    const batch = writeBatch(db);
    for (const p of INITIAL_PRODUCTS) {
      batch.set(doc(db, 'products', p.id), {
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const b of INITIAL_BANNERS) {
      batch.set(doc(db, 'banners', b.id), {
        ...b,
        updatedAt: serverTimestamp(),
      });
    }
    for (const pr of INITIAL_PROMOTIONS) {
      batch.set(doc(db, 'promotions', pr.id), {
        ...pr,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'siteConfig', 'main'), {
      ...INITIAL_SITE_CONFIG,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await logAdminAction('Inicializou catálogo demonstrativo no Firestore', 'catalog-seed');
    await Promise.all([refreshPublicData(), refreshAdminData()]);
    showToast('Catálogo inicial salvo no Firestore!');
  };

  const saveProductAdmin = async (product: Product) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    const ref = doc(db, 'products', product.id);
    const exists = (await getDoc(ref)).exists();
    try {
      await setDoc(ref, {
        ...product,
        createdAt: exists && product.createdAt ? product.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(exists ? 'Editou produto' : 'Cadastrou produto', product.sku);
      await Promise.all([refreshPublicData(), refreshAdminData()]);
      showToast('Produto salvo com sucesso.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${product.id}`);
    }
  };

  const deleteProductAdmin = async (productId: string) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    try {
      await deleteDoc(doc(db, 'products', productId));
      await logAdminAction('Excluiu produto', productId);
      await Promise.all([refreshPublicData(), refreshAdminData()]);
      showToast('Produto removido.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  const saveBannerAdmin = async (banner: Banner) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    try {
      await setDoc(doc(db, 'banners', banner.id), {
        ...banner,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('Atualizou banner', banner.id);
      await refreshPublicData();
      showToast('Banner salvo.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `banners/${banner.id}`);
    }
  };

  const deleteBannerAdmin = async (bannerId: string) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    try {
      await deleteDoc(doc(db, 'banners', bannerId));
      await logAdminAction('Excluiu banner', bannerId);
      await refreshPublicData();
      showToast('Banner removido.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `banners/${bannerId}`);
    }
  };

  const savePromotionAdmin = async (promo: Promotion) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    const ref = doc(db, 'promotions', promo.id);
    const exists = (await getDoc(ref)).exists();
    try {
      await setDoc(ref, {
        ...promo,
        createdAt: exists && promo.createdAt ? promo.createdAt : serverTimestamp(),
      });
      await logAdminAction('Salvou campanha promocional', promo.code);
      await Promise.all([refreshPublicData(), refreshAdminData()]);
      showToast('Promoção salva.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `promotions/${promo.id}`);
    }
  };

  const deletePromotionAdmin = async (promoId: string) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    try {
      await deleteDoc(doc(db, 'promotions', promoId));
      await logAdminAction('Removeu promoção', promoId);
      await Promise.all([refreshPublicData(), refreshAdminData()]);
      showToast('Promoção removida.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `promotions/${promoId}`);
    }
  };

  const updateOrderAdmin = async (
    orderId: string,
    patch: {
      status?: OrderStatus;
      paymentStatus?: string;
      trackingCode?: string;
      trackingEvent?: { date: string; location: string; description: string };
      note?: string;
    }
  ) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    const current = allOrdersAdmin.find((o) => o.id === orderId);
    if (!current) return;

    const nextStatusHistory = [...(current.statusHistory || [])];
    if (patch.status && patch.status !== current.status) {
      nextStatusHistory.push({
        status: patch.status,
        date: new Date().toISOString(),
        note: patch.note || `Alterado por ${user?.email}`,
      });
    }

    const nextTrackingEvents = [...(current.trackingEvents || [])];
    if (patch.trackingEvent) {
      nextTrackingEvents.unshift(patch.trackingEvent);
    }

    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: patch.status || current.status,
        paymentStatus: patch.paymentStatus || current.paymentStatus,
        trackingCode: patch.trackingCode !== undefined ? patch.trackingCode : current.trackingCode || '',
        statusHistory: nextStatusHistory,
        trackingEvents: nextTrackingEvents,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(`Atualizou pedido para ${patch.status || current.status}`, current.orderNumber);
      await refreshAdminData();
      showToast('Pedido atualizado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const moderateReviewAdmin = async (reviewId: string, approved: boolean) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    try {
      await updateDoc(doc(db, 'reviews', reviewId), { approved });
      await logAdminAction(approved ? 'Aprovou avaliação' : 'Ocultou avaliação', reviewId);
      await Promise.all([refreshPublicData(), refreshAdminData()]);
      showToast('Moderação atualizada.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
    }
  };

  const deleteReviewAdmin = async (reviewId: string) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
      await logAdminAction('Removeu avaliação', reviewId);
      await Promise.all([refreshPublicData(), refreshAdminData()]);
      showToast('Avaliação removida.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
    }
  };

  const saveSiteConfigAdmin = async (config: SiteConfig) => {
    if (!isAdmin) throw new Error('Acesso restrito.');
    try {
      await setDoc(doc(db, 'siteConfig', 'main'), {
        ...config,
        id: 'main',
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('Atualizou conteúdo institucional/FAQ', 'siteConfig/main');
      await refreshPublicData();
      showToast('Conteúdo institucional atualizado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteConfig/main');
    }
  };

  const subscribeNewsletter = async (email: string) => {
    const cleanId = email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 100);
    const res = await fetch('/api/newsletter/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, consent: true }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
    if (!res.ok) throw new Error(data.error || 'Falha ao cadastrar e-mail.');

    try {
      await setDoc(doc(db, 'newsletter', cleanId), {
        email: email.trim().toLowerCase(),
        consent: true,
        active: true,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Newsletter Firestore record skipped:', err);
    }
    showToast(data.message || 'Inscrição confirmada.');
  };

  const deleteAccountData = async () => {
    if (!user) return;
    try {
      await Promise.all([
        deleteDoc(doc(db, 'users', user.uid)),
        deleteDoc(doc(db, 'carts', user.uid)),
        deleteDoc(doc(db, 'favorites', user.uid)),
      ]);
      await logOut();
      showToast('Seus dados pessoais foram excluídos conforme a LGPD.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}`);
    }
  };

  const cartCount = useMemo(
    () => cart.reduce((total, item) => total + item.quantity, 0),
    [cart]
  );

  const value: StoreContextValue = {
    authReady,
    user,
    isAdmin,
    userProfile,
    products,
    allProductsAdmin,
    banners,
    promotions,
    siteConfig,
    cart,
    cartCount,
    cartOpen,
    setCartOpen,
    favorites,
    appliedCoupon,
    couponError,
    searchHistory,
    orders,
    allOrdersAdmin,
    allCustomersAdmin,
    reviews,
    allReviewsAdmin,
    auditLogs,
    isCatalogSeeded,
    loadingStore,
    toastMessage,
    showToast,
    loginWithGoogle,
    logout,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    applyCouponCode,
    removeCoupon,
    toggleFavorite,
    addSearchHistory,
    clearSearchHistory,
    saveUserProfile,
    saveUserAddresses,
    createOrder,
    requestOrderReturn,
    submitReview,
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
    subscribeNewsletter,
    refreshPublicData,
    refreshAdminData,
    deleteAccountData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider.');
  return ctx;
}
