import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  apiFetch,
  formatBRL,
  formatDateBR,
  ORDER_PIPELINE_STEPS,
  ORDER_STATUS_META,
} from '../lib/api';
import type {
  AuthUser,
  DeliveryMethod,
  LoyaltyTransaction,
  OrderRecord,
  OrderStatus,
  PickupPoint,
  ProductItem,
  ShippingZone,
} from '../types';
import { DIGITAL_SEO_PAGES, GRAFICA_SEO_PAGES } from '../data/seoPages';
import { SeoFooter } from './SeoFooter';

interface StorefrontViewProps {
  user: AuthUser | null;
  onNavigate: (path: string) => void;
  onOpenAuth: (tab?: 'login' | 'register') => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
  onRefreshAuth: () => void;
}

interface TrackedOrder {
  orderNumber: string;
  customerFirstName: string;
  productName: string;
  productSpecs: string;
  quantity: number;
  totalPrice: number;
  pointsEarned: number;
  status: OrderStatus;
  paymentStatus: string;
  trackingCode: string | null;
  createdAt: string;
  updatedAt: string;
}

const HERO_IMAGE = '/src/assets/images/hero_print_studio_1795915260718.jpg';

export function StorefrontView({
  user,
  onNavigate,
  onOpenAuth,
  onOpenAdmin,
  onLogout,
  onRefreshAuth,
}: StorefrontViewProps) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loyaltyConfig, setLoyaltyConfig] = useState({ pointsPerReal: 1, pointValueReais: 0.05 });
  const [storeRules, setStoreRules] = useState({
    minOrderValue: 50,
    defaultDeliveryDays: 7,
    freeDeliveryMaxKm: 5,
  });
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Order configurator drawer state
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [lots, setLots] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [artworkNote, setArtworkNote] = useState('');
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('retirada');
  const [selectedPickupId, setSelectedPickupId] = useState<number | ''>('');
  const [selectedZoneId, setSelectedZoneId] = useState<number | ''>('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  // Order tracker state
  const [trackCode, setTrackCode] = useState('MF-2026-1042');
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);

  // Authenticated customer orders & loyalty drawer
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [myTransactions, setMyTransactions] = useState<LoyaltyTransaction[]>([]);
  const [myPoints, setMyPoints] = useState(0);
  const [myTier, setMyTier] = useState<string>('Bronze');

  useEffect(() => {
    loadCatalog();
    handleTrackSubmit(undefined, 'MF-2026-1042');
  }, []);

  useEffect(() => {
    if (user) {
      setCustomerName(user.name);
      setCustomerPhone(user.phone || '');
      loadMyAccount();
    }
  }, [user]);

  async function loadCatalog() {
    setLoadingProducts(true);
    try {
      const data = await apiFetch<{
        products: ProductItem[];
        loyalty: { pointsPerReal: number; pointValueReais: number };
        storeRules?: { minOrderValue: number; defaultDeliveryDays: number; freeDeliveryMaxKm: number };
        pickupPoints?: PickupPoint[];
        shippingZones?: ShippingZone[];
      }>('/api/products');
      setProducts(data.products);
      setLoyaltyConfig(data.loyalty);
      if (data.storeRules) setStoreRules(data.storeRules);
      if (data.pickupPoints) {
        setPickupPoints(data.pickupPoints);
        if (data.pickupPoints[0]) setSelectedPickupId(data.pickupPoints[0].id);
      }
      if (data.shippingZones) {
        setShippingZones(data.shippingZones);
        if (data.shippingZones[0]) setSelectedZoneId(data.shippingZones[0].id);
      }
    } catch (error) {
      console.error('Failed to load products:', error);
    } finally {
      setLoadingProducts(false);
    }
  }

  async function loadMyAccount() {
    try {
      const data = await apiFetch<{
        orders: OrderRecord[];
        loyaltyPoints: number;
        loyaltyTier: string;
        transactions: LoyaltyTransaction[];
      }>('/api/my/orders');
      setMyOrders(data.orders);
      setMyPoints(data.loyaltyPoints);
      setMyTier(data.loyaltyTier);
      setMyTransactions(data.transactions);
    } catch {
      // ignore if guest
    }
  }

  async function handleTrackSubmit(e?: React.FormEvent, overrideCode?: string) {
    if (e) e.preventDefault();
    const target = (overrideCode ?? trackCode).trim();
    if (!target) return;
    setTrackLoading(true);
    setTrackError(null);
    try {
      const data = await apiFetch<TrackedOrder>(`/api/orders/track/${encodeURIComponent(target)}`);
      setTrackedOrder(data);
    } catch (err: any) {
      setTrackedOrder(null);
      setTrackError(err.message || 'Pedido não encontrado.');
    } finally {
      setTrackLoading(false);
    }
  }

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ['Todos', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory === 'Todos' || p.category === selectedCategory;
      const q = searchTerm.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.paper.toLowerCase().includes(q) ||
        p.format.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, searchTerm]);

  function openConfigurator(product: ProductItem) {
    setSelectedProduct(product);
    const minLots = product.salePrice < storeRules.minOrderValue ? Math.ceil(storeRules.minOrderValue / product.salePrice) : 1;
    setLots(minLots);
    setArtworkNote('');
    setPointsToRedeem(0);
    setDeliveryMethod('retirada');
    setDeliveryAddress('');
    setOrderError(null);
    setConfirmedOrder(null);
  }

  const checkoutSubtotal = selectedProduct ? Math.round(selectedProduct.salePrice * lots * 100) / 100 : 0;
  const belowMinOrder = checkoutSubtotal < storeRules.minOrderValue;
  const selectedZone = shippingZones.find((z) => z.id === Number(selectedZoneId)) || shippingZones[0] || null;
  const shippingFee = deliveryMethod === 'entrega' ? Number(selectedZone?.fee || 0) : 0;
  const maxRedeemablePoints = user
    ? Math.min(myPoints || user.loyaltyPoints, Math.floor((checkoutSubtotal * 0.5) / loyaltyConfig.pointValueReais))
    : 0;
  const appliedDiscount = Math.round(pointsToRedeem * loyaltyConfig.pointValueReais * 100) / 100;
  const checkoutTotal = Math.max(0, Math.round((checkoutSubtotal - appliedDiscount + shippingFee) * 100) / 100);
  const estimatedEarnedPoints = Math.round(Math.max(0, checkoutSubtotal - appliedDiscount) * loyaltyConfig.pointsPerReal);

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProduct) return;
    if (belowMinOrder) {
      setOrderError(`O pedido mínimo é de ${formatBRL(storeRules.minOrderValue)}. Aumente a quantidade de lotes.`);
      return;
    }
    setSubmittingOrder(true);
    setOrderError(null);

    try {
      const res = await apiFetch<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          productId: selectedProduct.id,
          lots,
          customerName,
          customerPhone,
          artworkNote,
          pointsToRedeem: user ? pointsToRedeem : 0,
          deliveryMethod,
          pickupPointId: deliveryMethod === 'retirada' ? Number(selectedPickupId) || undefined : undefined,
          shippingZoneId: deliveryMethod === 'entrega' ? Number(selectedZoneId) || undefined : undefined,
          deliveryAddress: deliveryMethod === 'entrega' ? deliveryAddress : undefined,
        }),
      });
      setConfirmedOrder(res.order);
      setTrackCode(res.order.orderNumber);
      handleTrackSubmit(undefined, res.order.orderNumber);
      if (user) {
        loadMyAccount();
        onRefreshAuth();
      }
    } catch (err: any) {
      setOrderError(err.message || 'Erro ao finalizar pedido.');
    } finally {
      setSubmittingOrder(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7FA] text-[#1E184A] flex flex-col">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#1E184A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <a href="#topo" className="flex items-center shrink-0 whitespace-nowrap">
            <img
              src="/assets/aistudio/mega_9f4bc9ae.png"
              alt="Megaflood"
              className="h-9 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </a>

          {/* Zone 2: 4 concise single-line text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#1E184A]/75">
            <a
              href="#catalogo"
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              Catálogo
            </a>
            <a
              href="#rastrear"
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              Rastrear Pedido
            </a>
            <a
              href="#fidelidade"
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              Clube Fidelidade
            </a>
            <a
              href="#servicos-atibaia"
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              Serviços Atibaia
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  loadMyAccount();
                  setAccountDrawerOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#1E184A] hover:bg-[#2A2262] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span className="max-w-[120px] truncate">{user.name.split(' ')[0]}</span>
                <span className="text-[#F6C5D7] tabular-nums">{myPoints || user.loyaltyPoints} pts</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Entrar
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#1E184A] hover:bg-[#F8F7FA]"
              aria-label="Abrir menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#1E184A]/10 bg-white px-4 py-3 space-y-1">
            <a
              href="#catalogo"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#1E184A] hover:bg-[#F8F7FA]"
            >
              Catálogo de Impressos
            </a>
            <a
              href="#rastrear"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#1E184A] hover:bg-[#F8F7FA]"
            >
              Rastrear Pedido
            </a>
            <a
              href="#fidelidade"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#1E184A] hover:bg-[#F8F7FA]"
            >
              Clube Megaflood
            </a>
            <a
              href="#servicos-atibaia"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#1E184A] hover:bg-[#F8F7FA]"
            >
              Serviços em Atibaia
            </a>
          </div>
        )}
      </header>

      {/* Section 1: Storefront Hero — Balanced 2-column items-stretch split */}
      <section id="topo" className="bg-white border-b border-[#1E184A]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-[#B91345] mb-3">
                Gráfica Online Megaflood · Produção Profissional e Acompanhamento via WhatsApp
              </p>
              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#1E184A] tracking-tight leading-[1.12] max-w-xl"
                style={{ textWrap: 'balance' }}
              >
                Impressos de alto padrão com entrega ágil e rastreio em tempo real.
              </h1>
              <p className="mt-5 text-base text-[#1E184A]/70 leading-relaxed max-w-lg">
                Escolha seus materiais gráficos com preço atualizado direto da nossa tabela industrial,
                receba confirmações automáticas no WhatsApp a cada etapa e acumule pontos para abater em novas compras.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#catalogo"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Ver Catálogo Completo
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#rastrear"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#F8F7FA] hover:bg-[#1E184A]/8 text-[#1E184A] text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Acompanhar Pedido
                </a>
              </div>

              <div className="mt-10 pt-6 border-t border-[#1E184A]/10 grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xl font-bold text-[#1E184A] tabular-nums">
                    {storeRules.defaultDeliveryDays} dias úteis
                  </p>
                  <p className="text-xs text-[#1E184A]/60 mt-0.5">Produção SP + frete</p>
                </div>
                <div>
                  <p className="text-xl font-bold text-[#B91345] tabular-nums">
                    Até {storeRules.freeDeliveryMaxKm} km
                  </p>
                  <p className="text-xs text-[#1E184A]/60 mt-0.5">Entrega grátis ou retirada</p>
                </div>
                <div>
                  <p className="text-xl font-bold text-[#1E184A] tabular-nums">
                    {formatBRL(storeRules.minOrderValue)}
                  </p>
                  <p className="text-xs text-[#1E184A]/60 mt-0.5">Pedido mínimo</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[440px] rounded-2xl overflow-hidden bg-[#1E184A]/5 border border-[#1E184A]/10">
                <img
                  src={HERO_IMAGE}
                  alt="Materiais gráficos impressos Megaflood: cartões de visita, folders e adesivos"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Product Catalog */}
      <section id="catalogo" className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1E184A] tracking-tight">
              Catálogo de Impressos
            </h2>
            <p className="text-sm text-[#1E184A]/65 mt-1">
              Prazo de {storeRules.defaultDeliveryDays} dias úteis · Pedido mínimo {formatBRL(storeRules.minOrderValue)} · Entrega grátis até {storeRules.freeDeliveryMaxKm} km ou retirada gratuita em pontos de Atibaia e outras cidades.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar cartão, adesivo, folder..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
            />
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-8">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#1E184A] text-white'
                  : 'bg-white text-[#1E184A]/70 border border-[#1E184A]/10 hover:text-[#1E184A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-[#1E184A]/8 p-4 animate-pulse">
                <div className="aspect-[4/3] bg-[#1E184A]/8 rounded-xl mb-4" />
                <div className="h-4 bg-[#1E184A]/10 rounded w-1/3 mb-2" />
                <div className="h-5 bg-[#1E184A]/10 rounded w-4/5 mb-4" />
                <div className="h-8 bg-[#1E184A]/10 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-12 text-center">
            <p className="text-base font-semibold text-[#1E184A]">Nenhum impresso encontrado</p>
            <p className="text-sm text-[#1E184A]/60 mt-1">
              Tente outro termo de busca ou selecione todas as categorias.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Todos');
                setSearchTerm('');
              }}
              className="mt-4 px-4 py-2 rounded-xl bg-[#1E184A] text-white text-xs font-semibold"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const pts = Math.round(product.salePrice * loyaltyConfig.pointsPerReal);
              return (
                <article
                  key={product.id}
                  className="group bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <div className="aspect-[4/3] bg-[#F3F1F7] overflow-hidden">
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <div className="text-xs text-[#1E184A]/55 font-medium flex items-center gap-1.5">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{product.quantity.toLocaleString('pt-BR')} un.</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.productionDays} dias úteis</span>
                    </div>

                    <h3 className="text-base font-bold text-[#1E184A] mt-2 leading-snug">
                      {product.name}
                    </h3>

                    <p className="text-xs text-[#1E184A]/65 mt-1.5 line-clamp-2">
                      {product.format} · {product.paper} · {product.finish}
                    </p>

                    <div className="mt-auto pt-5 flex items-end justify-between gap-3 border-t border-[#1E184A]/8">
                      <div>
                        <p className="text-xs text-[#B91345] font-medium tabular-nums">
                          +{pts} pts Clube Megaflood
                        </p>
                        <p className="text-xl font-extrabold text-[#1E184A] font-mono tabular-nums mt-0.5">
                          {formatBRL(product.salePrice)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openConfigurator(product)}
                        className="px-4 py-2.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Pedir
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Real-Time Order Tracker + Clube Megaflood Loyalty */}
      <section className="bg-white border-t border-[#1E184A]/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Live Order Tracker */}
          <div id="rastrear" className="lg:col-span-7">
            <h2 className="text-2xl font-bold text-[#1E184A] tracking-tight">
              Acompanhe seu pedido em tempo real
            </h2>
            <p className="text-sm text-[#1E184A]/65 mt-1">
              Cada atualização feita na nossa linha de produção envia um alerta automático para o seu WhatsApp.
            </p>

            <form onSubmit={(e) => handleTrackSubmit(e)} className="mt-5 flex gap-2">
              <input
                type="text"
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="Digite o código (ex: MF-2026-1042)"
                className="flex-1 px-4 py-3 text-sm font-mono bg-[#F8F7FA] rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
              />
              <button
                type="submit"
                disabled={trackLoading}
                className="px-5 py-3 rounded-xl bg-[#1E184A] hover:bg-[#2A2262] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {trackLoading ? 'Buscando...' : 'Consultar'}
              </button>
            </form>

            {trackError && (
              <p className="mt-3 text-xs font-medium text-rose-600">{trackError}</p>
            )}

            {trackedOrder && (
              <div className="mt-6 p-6 rounded-2xl bg-[#F8F7FA] border border-[#1E184A]/10">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#1E184A]/10">
                  <div>
                    <div className="text-xs text-[#1E184A]/60 font-mono">
                      {trackedOrder.orderNumber} · Cliente: {trackedOrder.customerFirstName}
                    </div>
                    <h3 className="text-base font-bold text-[#1E184A] mt-1">
                      {trackedOrder.productName}
                    </h3>
                    <p className="text-xs text-[#1E184A]/65 mt-0.5">
                      {trackedOrder.quantity.toLocaleString('pt-BR')} un. · {trackedOrder.productSpecs}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-[#B91345]">
                      {ORDER_STATUS_META[trackedOrder.status]?.label}
                    </span>
                    <p className="text-xs text-[#1E184A]/55 tabular-nums mt-0.5">
                      Atualizado em {formatDateBR(trackedOrder.updatedAt)}
                    </p>
                  </div>
                </div>

                {/* Step-by-step visual progress */}
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {ORDER_PIPELINE_STEPS.map((stepKey) => {
                    const meta = ORDER_STATUS_META[stepKey];
                    const currentStep = ORDER_STATUS_META[trackedOrder.status]?.step ?? 0;
                    const done = currentStep >= meta.step && currentStep > 0;
                    const active = trackedOrder.status === stepKey;
                    return (
                      <div
                        key={stepKey}
                        className={`p-2.5 rounded-xl border text-center transition-colors ${
                          active
                            ? 'bg-[#B91345] border-[#B91345] text-white'
                            : done
                              ? 'bg-[#1E184A] border-[#1E184A] text-white'
                              : 'bg-white border-[#1E184A]/10 text-[#1E184A]/45'
                        }`}
                      >
                        <div className="text-[11px] font-bold leading-tight">{meta.shortLabel}</div>
                      </div>
                    );
                  })}
                </div>

                {trackedOrder.trackingCode && (
                  <p className="mt-4 text-xs text-[#1E184A]/75 font-mono">
                    Código de rastreio: <strong className="text-[#1E184A]">{trackedOrder.trackingCode}</strong>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Clube Megaflood Loyalty */}
          <div id="fidelidade" className="lg:col-span-5">
            <div className="h-full rounded-2xl bg-[#1E184A] text-white p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-[#F6C5D7] text-xs font-semibold">
                  <Award className="w-4 h-4" />
                  <span>Programa de Pontos Clube Megaflood</span>
                </div>
                <h2 className="text-2xl font-bold mt-2 tracking-tight">
                  Compre, acumule pontos e pague menos na recompra.
                </h2>
                <p className="text-sm text-white/75 mt-2 leading-relaxed">
                  Cada R$ 1,00 em impressos gera {loyaltyConfig.pointsPerReal} ponto base. Quanto mais sua empresa imprime, maior o multiplicador de pontos para trocar por desconto imediato no carrinho.
                </p>

                <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-white/8 border border-white/10">
                    <p className="font-bold text-white">Bronze · 1.0x</p>
                    <p className="text-white/65 mt-0.5 tabular-nums">0 a 499 pts</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/8 border border-white/10">
                    <p className="font-bold text-white">Prata · 1.25x</p>
                    <p className="text-white/65 mt-0.5 tabular-nums">500 a 1.499 pts</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/8 border border-white/10">
                    <p className="font-bold text-[#F6C5D7]">Ouro · 1.5x</p>
                    <p className="text-white/65 mt-0.5 tabular-nums">1.500 a 2.999 pts</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#B91345]/35 border border-[#B91345]/50">
                    <p className="font-bold text-white">Diamante · 2.0x</p>
                    <p className="text-white/80 mt-0.5 tabular-nums">3.000+ pts</p>
                  </div>
                </div>
              </div>

              <div className="mt-7 pt-5 border-t border-white/12 flex items-center justify-between gap-4">
                {user ? (
                  <>
                    <div>
                      <p className="text-xs text-white/65">Seu saldo ({myTier || user.loyaltyTier})</p>
                      <p className="text-xl font-bold font-mono tabular-nums text-[#F6C5D7]">
                        {(myPoints || user.loyaltyPoints).toLocaleString('pt-BR')} pts
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        loadMyAccount();
                        setAccountDrawerOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Ver Extrato
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-white/75">
                      Acesse na hora só com seu WhatsApp (sem e-mail) e ganhe <strong className="text-[#F6C5D7]">50 pontos</strong> de boas-vindas.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="px-4 py-2.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      Entrar via WhatsApp
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Preserved Atibaia Services Directory (Gráfica + Sites, Sistemas e IA) */}
      <section id="servicos-atibaia" className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#1E184A]/10 p-6 sm:p-7">
            <p className="text-xs font-semibold text-[#B91345]">Gráfica em Atibaia</p>
            <h2 className="text-xl font-bold text-[#1E184A] mt-1">
              Linhas de Impressos em Atibaia
            </h2>
            <p className="text-xs text-[#1E184A]/65 mt-1">
              Acesse a página dedicada de cada produto com prazos, especificações e pedido direto.
            </p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {GRAFICA_SEO_PAGES.map((p) => (
                <a
                  key={p.path}
                  href={p.path}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onNavigate(p.path);
                  }}
                  className="group flex items-center justify-between px-4 py-3 rounded-xl bg-[#F8F7FA] hover:bg-[#FCE7EF]/60 border border-[#1E184A]/8 transition-colors text-xs font-semibold text-[#1E184A]"
                >
                  <span>{p.navLabel} em Atibaia</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#B91345] group-hover:translate-x-0.5 transition-transform" />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#1E184A] text-white rounded-2xl p-6 sm:p-7">
            <p className="text-xs font-semibold text-[#F6C5D7]">Soluções Digitais & Automação</p>
            <h2 className="text-xl font-bold mt-1">
              Sites, Landing Pages, Sistemas e IA em Atibaia
            </h2>
            <p className="text-xs text-white/70 mt-1">
              Além da gráfica, aceleramos suas vendas digitais com SEO para o Google e atendimento automatizado.
            </p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DIGITAL_SEO_PAGES.map((p) => (
                <a
                  key={p.path}
                  href={p.path}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onNavigate(p.path);
                  }}
                  className="group p-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-sm font-bold text-white">{p.navLabel}</h3>
                    <p className="text-[11px] text-white/65 mt-1 line-clamp-2">{p.description}</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#F6C5D7]">
                    Ver página
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      <SeoFooter onNavigate={onNavigate} />

      {/* Order Configurator & Checkout Slide-Over Drawer */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#151036]/55 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="px-6 py-5 border-b border-[#1E184A]/10 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <p className="text-xs text-[#B91345] font-semibold">{selectedProduct.category}</p>
                <h3 className="text-lg font-bold text-[#1E184A] leading-tight">
                  {confirmedOrder ? 'Pedido Confirmado' : 'Configurar Pedido'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="p-2 rounded-lg text-[#1E184A]/60 hover:bg-[#F8F7FA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedOrder ? (
              <div className="p-6 space-y-6 flex-1">
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                    <Check className="w-5 h-5" />
                    <span>Pedido {confirmedOrder.orderNumber} recebido!</span>
                  </div>
                  <p className="text-xs text-emerald-700 mt-1.5 leading-relaxed">
                    Enviamos a confirmação automática no WhatsApp informado. Você também acumulou{' '}
                    <strong>+{confirmedOrder.pointsEarned} pontos</strong> no Clube Megaflood.
                  </p>
                </div>

                <div className="space-y-3 text-sm border-t border-b border-[#1E184A]/10 py-4">
                  <div className="flex justify-between">
                    <span className="text-[#1E184A]/65">Produto</span>
                    <span className="font-semibold text-right">{confirmedOrder.productName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#1E184A]/65">Tiragem total</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {confirmedOrder.quantity.toLocaleString('pt-BR')} un.
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#1E184A]/65">Entrega / Retirada</span>
                    <span className="font-semibold text-right">
                      {confirmedOrder.deliveryMethod === 'retirada'
                        ? `Retirada Grátis · ${confirmedOrder.pickupPointName || 'Ponto Megaflood'}`
                        : `Entrega · ${confirmedOrder.shippingZoneName || 'Motoboy'} (${confirmedOrder.shippingFee === 0 ? 'Grátis' : formatBRL(confirmedOrder.shippingFee)})`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#1E184A]/65">Prazo estimado</span>
                    <span className="font-semibold text-right">{storeRules.defaultDeliveryDays} dias úteis</span>
                  </div>
                  {confirmedOrder.loyaltyDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Desconto Fidelidade ({confirmedOrder.pointsRedeemed} pts)</span>
                      <span className="font-mono tabular-nums font-semibold">
                        - {formatBRL(confirmedOrder.loyaltyDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold pt-2 border-t border-[#1E184A]/10">
                    <span>Total do pedido</span>
                    <span className="font-mono tabular-nums text-[#B91345]">
                      {formatBRL(confirmedOrder.totalPrice)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProduct(null);
                      const el = document.getElementById('rastrear');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="w-full py-3 rounded-xl bg-[#1E184A] text-white text-sm font-semibold"
                  >
                    Acompanhar status em tempo real
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="w-full py-2.5 rounded-xl bg-[#F8F7FA] text-[#1E184A] text-xs font-semibold"
                  >
                    Continuar comprando
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateOrder} className="p-6 space-y-5 flex-1 flex flex-col">
                <div className="flex gap-4 items-center">
                  <img
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.name}
                    className="w-24 h-20 rounded-xl object-cover shrink-0 border border-[#1E184A]/10"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <h4 className="font-bold text-sm text-[#1E184A]">{selectedProduct.name}</h4>
                    <p className="text-xs text-[#1E184A]/65 mt-1">
                      {selectedProduct.format} · {selectedProduct.paper}
                    </p>
                    <p className="text-xs text-[#1E184A]/65">{selectedProduct.finish}</p>
                  </div>
                </div>

                {/* Quantity / Lots Selector */}
                <div className="p-4 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#1E184A]">Quantidade de lotes</p>
                    <p className="text-xs text-[#1E184A]/60 tabular-nums mt-0.5">
                      {(selectedProduct.quantity * lots).toLocaleString('pt-BR')} unidades · Prazo {storeRules.defaultDeliveryDays} dias úteis
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLots((v) => Math.max(1, v - 1))}
                      className="w-9 h-9 rounded-lg bg-white border border-[#1E184A]/15 font-bold text-[#1E184A]"
                    >
                      −
                    </button>
                    <span className="w-8 text-center font-mono font-bold tabular-nums">{lots}</span>
                    <button
                      type="button"
                      onClick={() => setLots((v) => Math.min(20, v + 1))}
                      className="w-9 h-9 rounded-lg bg-white border border-[#1E184A]/15 font-bold text-[#1E184A]"
                    >
                      +
                    </button>
                  </div>
                </div>

                {belowMinOrder && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
                    Pedido mínimo de <strong>{formatBRL(storeRules.minOrderValue)}</strong>. Adicione mais lotes para liberar a finalização.
                  </div>
                )}

                {/* Delivery / Pickup Selector */}
                <div className="space-y-3 p-4 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10">
                  <p className="text-xs font-bold text-[#1E184A]">Como deseja receber seu pedido?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('retirada')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        deliveryMethod === 'retirada'
                          ? 'bg-[#1E184A] text-white border-[#1E184A]'
                          : 'bg-white text-[#1E184A] border-[#1E184A]/15'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Retirada Grátis</span>
                      </div>
                      <p className={`text-[11px] mt-0.5 ${deliveryMethod === 'retirada' ? 'text-white/75' : 'text-[#1E184A]/60'}`}>
                        Atibaia e outras cidades
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('entrega')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        deliveryMethod === 'entrega'
                          ? 'bg-[#1E184A] text-white border-[#1E184A]'
                          : 'bg-white text-[#1E184A] border-[#1E184A]/15'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Truck className="w-3.5 h-3.5" />
                        <span>Entrega / Motoboy</span>
                      </div>
                      <p className={`text-[11px] mt-0.5 ${deliveryMethod === 'entrega' ? 'text-white/75' : 'text-[#1E184A]/60'}`}>
                        Grátis até {storeRules.freeDeliveryMaxKm} km
                      </p>
                    </button>
                  </div>

                  {deliveryMethod === 'retirada' ? (
                    <div>
                      <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                        Escolha o Ponto de Retirada (Grátis)
                      </label>
                      <select
                        value={selectedPickupId}
                        onChange={(e) => setSelectedPickupId(Number(e.target.value))}
                        className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#1E184A]/15 bg-white focus:outline-none focus:border-[#B91345]"
                      >
                        {pickupPoints.map((pt) => (
                          <option key={pt.id} value={pt.id}>
                            {pt.city}/{pt.state} — {pt.name} ({pt.neighborhood})
                          </option>
                        ))}
                      </select>
                      {pickupPoints.find((p) => p.id === Number(selectedPickupId)) && (
                        <p className="text-[11px] text-[#1E184A]/65 mt-1.5">
                          {pickupPoints.find((p) => p.id === Number(selectedPickupId))?.address} ·{' '}
                          {pickupPoints.find((p) => p.id === Number(selectedPickupId))?.hours}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          Região / Faixa de Frete
                        </label>
                        <select
                          value={selectedZoneId}
                          onChange={(e) => setSelectedZoneId(Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#1E184A]/15 bg-white focus:outline-none focus:border-[#B91345]"
                        >
                          {shippingZones.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.name} — {z.fee === 0 ? 'GRÁTIS' : formatBRL(z.fee)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          Endereço completo e bairro
                        </label>
                        <input
                          type="text"
                          required={deliveryMethod === 'entrega'}
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Rua, número, bairro e cidade"
                          className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Customer Contact (No email required) */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                        Seu nome completo
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ex: Mariana Costa"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                        WhatsApp com DDD
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="(11) 99999-9999"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                      Link da arte ou observações técnicas
                    </label>
                    <textarea
                      rows={2}
                      value={artworkNote}
                      onChange={(e) => setArtworkNote(e.target.value)}
                      placeholder="Ex: Enviar PDF/X-1a pelo WhatsApp após confirmação, verniz somente no logotipo..."
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                    />
                  </div>
                </div>

                {/* Loyalty Redemption (when logged in with points) */}
                {user && maxRedeemablePoints > 0 && (
                  <div className="p-4 rounded-xl bg-[#FCE7EF]/60 border border-[#B91345]/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#1E184A]">
                      <span>Usar pontos Clube Megaflood</span>
                      <span className="font-mono text-[#B91345] tabular-nums">
                        {pointsToRedeem} pts (−{formatBRL(appliedDiscount)})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={maxRedeemablePoints}
                      step={10}
                      value={pointsToRedeem}
                      onChange={(e) => setPointsToRedeem(Number(e.target.value))}
                      className="w-full mt-2 accent-[#B91345]"
                    />
                    <div className="flex justify-between text-[11px] text-[#1E184A]/65 tabular-nums">
                      <span>0 pts</span>
                      <span>Disponível p/ este pedido: {maxRedeemablePoints} pts</span>
                    </div>
                  </div>
                )}

                {orderError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                    {orderError}
                  </div>
                )}

                <div className="mt-auto pt-4 border-t border-[#1E184A]/10 space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#1E184A]/65">Subtotal</span>
                    <span className="font-mono tabular-nums font-medium">{formatBRL(checkoutSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#1E184A]/65">
                      {deliveryMethod === 'retirada' ? 'Retirada no ponto' : 'Frete / Motoboy'}
                    </span>
                    <span className={`font-mono tabular-nums font-semibold ${shippingFee === 0 ? 'text-emerald-700' : 'text-[#1E184A]'}`}>
                      {shippingFee === 0 ? 'Grátis' : formatBRL(shippingFee)}
                    </span>
                  </div>
                  {appliedDiscount > 0 && (
                    <div className="flex items-center justify-between text-sm text-emerald-700">
                      <span>Desconto Fidelidade</span>
                      <span className="font-mono tabular-nums font-semibold">− {formatBRL(appliedDiscount)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-lg font-extrabold text-[#1E184A] pt-1">
                    <span>Total</span>
                    <span className="font-mono tabular-nums text-[#B91345]">{formatBRL(checkoutTotal)}</span>
                  </div>
                  <p className="text-xs text-[#1E184A]/60 tabular-nums">
                    Prazo estimado: <strong>{storeRules.defaultDeliveryDays} dias úteis</strong> · Você ganhará{' '}
                    <strong>+{estimatedEarnedPoints} pontos</strong>.
                  </p>
                  <button
                    type="submit"
                    disabled={submittingOrder || belowMinOrder}
                    className="w-full py-3.5 px-4 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-bold transition-colors disabled:opacity-50"
                  >
                    {submittingOrder ? 'Enviando pedido...' : 'Finalizar Pedido e Receber no WhatsApp'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Customer Account & Loyalty Slide-Over */}
      {accountDrawerOpen && user && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#151036]/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="px-6 py-5 bg-[#1E184A] text-white flex items-center justify-between">
              <div>
                <p className="text-xs text-[#F6C5D7] font-semibold">Clube Megaflood · {myTier || user.loyaltyTier}</p>
                <h3 className="text-lg font-bold">{user.name}</h3>
                <p className="text-xs text-white/70">{user.phone || user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setAccountDrawerOpen(false)}
                className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="p-5 rounded-2xl bg-[#FCE7EF]/70 border border-[#B91345]/20 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#1E184A]/70">Saldo de Fidelidade</p>
                  <p className="text-2xl font-extrabold font-mono tabular-nums text-[#B91345] mt-0.5">
                    {(myPoints || user.loyaltyPoints).toLocaleString('pt-BR')} pts
                  </p>
                  <p className="text-xs text-[#1E184A]/65 mt-1">
                    Equivalente a {formatBRL((myPoints || user.loyaltyPoints) * loyaltyConfig.pointValueReais)} em descontos
                  </p>
                </div>
                <Award className="w-9 h-9 text-[#B91345]" />
              </div>

              <div>
                <h4 className="text-sm font-bold text-[#1E184A] flex items-center gap-2 mb-3">
                  <Package className="w-4 h-4 text-[#B91345]" />
                  Meus Pedidos ({myOrders.length})
                </h4>
                {myOrders.length === 0 ? (
                  <p className="text-xs text-[#1E184A]/60 py-4 text-center bg-[#F8F7FA] rounded-xl">
                    Você ainda não realizou pedidos nesta conta.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {myOrders.map((order) => (
                      <div
                        key={order.id}
                        className="p-3.5 rounded-xl border border-[#1E184A]/10 bg-[#F8F7FA]/60"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-[#1E184A]">{order.orderNumber}</span>
                          <span className={`font-semibold ${ORDER_STATUS_META[order.status]?.textClass}`}>
                            {ORDER_STATUS_META[order.status]?.label}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#1E184A] mt-1">{order.productName}</p>
                        <div className="flex items-center justify-between text-xs text-[#1E184A]/60 mt-1.5 tabular-nums">
                          <span>{formatDateBR(order.createdAt)}</span>
                          <span className="font-mono font-bold text-[#1E184A]">{formatBRL(order.totalPrice)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-sm font-bold text-[#1E184A] flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-[#B91345]" />
                  Extrato de Pontos
                </h4>
                {myTransactions.length === 0 ? (
                  <p className="text-xs text-[#1E184A]/60">Nenhuma movimentação registrada.</p>
                ) : (
                  <div className="divide-y divide-[#1E184A]/8">
                    {myTransactions.map((tx) => (
                      <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-medium text-[#1E184A]">{tx.description}</p>
                          <p className="text-[#1E184A]/50">{formatDateBR(tx.createdAt)}</p>
                        </div>
                        <span
                          className={`font-mono font-bold tabular-nums shrink-0 ${
                            tx.points >= 0 ? 'text-emerald-700' : 'text-[#B91345]'
                          }`}
                        >
                          {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-[#1E184A]/10 flex items-center justify-between gap-3">
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountDrawerOpen(false);
                    onOpenAdmin();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#1E184A] text-white text-xs font-semibold"
                >
                  Ir ao Painel Admin
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAccountDrawerOpen(false);
                  onLogout();
                }}
                className="px-4 py-2.5 rounded-xl border border-[#1E184A]/15 text-xs font-semibold text-[#1E184A] hover:bg-[#F8F7FA] flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
