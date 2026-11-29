import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  MapPin,
  Menu,
  Send,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  DIGITAL_SEO_PAGES,
  GRAFICA_SEO_PAGES,
  SEO_PAGE_MAP,
  type SeoPageConfig,
} from '../data/seoPages';
import { apiFetch, formatBRL } from '../lib/api';
import type {
  AuthUser,
  DeliveryMethod,
  DigitalQuote,
  OrderRecord,
  PickupPoint,
  ProductItem,
  ShippingZone,
} from '../types';
import { SeoFooter } from './SeoFooter';

interface SeoLandingPageProps {
  page: SeoPageConfig;
  user: AuthUser | null;
  onNavigate: (path: string) => void;
  onOpenAuth: (tab?: 'login' | 'register') => void;
  onOpenAdmin: () => void;
  onRefreshAuth: () => void;
}

const DIGITAL_FEATURE_OPTIONS: Record<string, string[]> = {
  '/criacao-de-sites-atibaia.html': [
    'SEO Local Google (1ª página)',
    'Botão WhatsApp Flutuante',
    'Catálogo de Serviços/Produtos',
    'Blog / Artigos',
    'Agendamento / Formulários',
    'Área do Cliente',
  ],
  '/landing-page-atibaia.html': [
    'Otimizada para Google Ads',
    'Pixel Meta / Tag Manager',
    'Copywriting Persuasivo',
    'Integração WhatsApp & CRM',
    'Formulário de Captura',
    'Prova Social / Depoimentos',
  ],
  '/sistemas-atibaia.html': [
    'Painel Administrativo',
    'Controle de Pedidos / Estoque',
    'CRM + WhatsApp (Evolution API)',
    'Cobranças Recorrentes',
    'Importação de Planilhas CSV',
    'Login com Permissões',
  ],
  '/ia-para-empresas-atibaia.html': [
    'Atendente IA WhatsApp 24h',
    'Tirar Pedidos via WhatsApp',
    'Qualificação de Leads no CRM',
    'Agendamento Automático',
    'Follow-up e Lembretes',
    'Integração OpenAI + ERP',
  ],
};

export function SeoLandingPage({
  page,
  user,
  onNavigate,
  onOpenAuth,
  onOpenAdmin,
  onRefreshAuth,
}: SeoLandingPageProps) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loyaltyPointsPerReal, setLoyaltyPointsPerReal] = useState(1);
  const [storeRules, setStoreRules] = useState({ minOrderValue: 50, defaultDeliveryDays: 7, freeDeliveryMaxKm: 5 });
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(page.group === 'grafica');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Quick Order Modal for Gráfica pages
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [lots, setLots] = useState(1);
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [artworkNote, setArtworkNote] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('retirada');
  const [selectedPickupId, setSelectedPickupId] = useState<number | ''>('');
  const [selectedZoneId, setSelectedZoneId] = useState<number | ''>('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  // Detailed Quote Form for Digital & IA pages
  const [leadName, setLeadName] = useState(user?.name || '');
  const [leadPhone, setLeadPhone] = useState(user?.phone || '');
  const [leadEmail, setLeadEmail] = useState(user?.email || '');
  const [leadCompany, setLeadCompany] = useState('');
  const [budgetRange, setBudgetRange] = useState('R$ 1.500 a R$ 3.000');
  const [desiredDeadline, setDesiredDeadline] = useState('15 a 30 dias');
  const [hasDomain, setHasDomain] = useState(false);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [leadDetails, setLeadDetails] = useState('');
  const [submittingLead, setSubmittingLead] = useState(false);
  const [createdQuote, setCreatedQuote] = useState<DigitalQuote | null>(null);
  const [leadError, setLeadError] = useState<string | null>(null);

  useEffect(() => {
    setOpenFaqIdx(0);
    setCreatedQuote(null);
    setSelectedFeatures([]);
    setLeadError(null);
    if (page.group === 'grafica') {
      setLoadingProducts(true);
      apiFetch<{
        products: ProductItem[];
        loyalty: { pointsPerReal: number };
        storeRules?: { minOrderValue: number; defaultDeliveryDays: number; freeDeliveryMaxKm: number };
        pickupPoints?: PickupPoint[];
        shippingZones?: ShippingZone[];
      }>('/api/products')
        .then((data) => {
          setProducts(data.products);
          setLoyaltyPointsPerReal(data.loyalty.pointsPerReal);
          if (data.storeRules) setStoreRules(data.storeRules);
          if (data.pickupPoints) {
            setPickupPoints(data.pickupPoints);
            if (data.pickupPoints[0]) setSelectedPickupId(data.pickupPoints[0].id);
          }
          if (data.shippingZones) {
            setShippingZones(data.shippingZones);
            if (data.shippingZones[0]) setSelectedZoneId(data.shippingZones[0].id);
          }
        })
        .finally(() => setLoadingProducts(false));
    }
  }, [page.path, page.group]);

  useEffect(() => {
    if (user) {
      setCustomerName((v) => v || user.name);
      setCustomerPhone((v) => v || user.phone || '');
      setLeadName((v) => v || user.name);
      setLeadEmail((v) => v || user.email);
      setLeadPhone((v) => v || user.phone || '');
    }
  }, [user]);

  const matchingProducts = useMemo(() => {
    if (page.group !== 'grafica') return [];
    const keywords = (page.catalogFilterKeywords || []).map((k) => k.toLowerCase());
    if (keywords.length === 0) return products.slice(0, 6);
    const matched = products.filter((p) => {
      const hay = `${p.name} ${p.category} ${p.paper} ${p.finish}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw));
    });
    return matched.length > 0 ? matched : products.slice(0, 3);
  }, [products, page]);

  const relatedPages = useMemo(
    () => page.relatedPaths.map((p) => SEO_PAGE_MAP[p]).filter(Boolean),
    [page.relatedPaths]
  );

  function handleNavLink(e: React.MouseEvent<HTMLAnchorElement>, path: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path);
  }

  const quickSubtotal = selectedProduct ? Math.round(selectedProduct.salePrice * lots * 100) / 100 : 0;
  const quickBelowMin = quickSubtotal < storeRules.minOrderValue;
  const quickZone = shippingZones.find((z) => z.id === Number(selectedZoneId)) || shippingZones[0] || null;
  const quickShippingFee = deliveryMethod === 'entrega' ? Number(quickZone?.fee || 0) : 0;
  const quickTotal = Math.round((quickSubtotal + quickShippingFee) * 100) / 100;

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProduct) return;
    if (quickBelowMin) {
      setOrderError(`Pedido mínimo de ${formatBRL(storeRules.minOrderValue)}. Aumente a quantidade de lotes.`);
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
          artworkNote: artworkNote || `Pedido pela página ${page.path}`,
          deliveryMethod,
          pickupPointId: deliveryMethod === 'retirada' ? Number(selectedPickupId) || undefined : undefined,
          shippingZoneId: deliveryMethod === 'entrega' ? Number(selectedZoneId) || undefined : undefined,
          deliveryAddress: deliveryMethod === 'entrega' ? deliveryAddress : undefined,
        }),
      });
      setConfirmedOrder(res.order);
      if (user) onRefreshAuth();
    } catch (err: any) {
      setOrderError(err.message || 'Erro ao enviar pedido.');
    } finally {
      setSubmittingOrder(false);
    }
  }

  function toggleFeature(feat: string) {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((item) => item !== feat) : [...prev, feat]
    );
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingLead(true);
    setLeadError(null);
    try {
      const res = await apiFetch<{ quote: DigitalQuote }>('/api/quotes', {
        method: 'POST',
        body: JSON.stringify({
          name: leadName,
          phone: leadPhone,
          email: leadEmail,
          company: leadCompany,
          serviceType: page.navLabel,
          sourcePath: page.path,
          budgetRange,
          desiredDeadline,
          hasDomain,
          features: selectedFeatures,
          projectDetails: leadDetails,
        }),
      });
      setCreatedQuote(res.quote);
      setLeadDetails('');
    } catch (err: any) {
      setLeadError(err.message || 'Erro ao enviar solicitação de cotação.');
    } finally {
      setSubmittingLead(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7FA] text-[#1E184A] flex flex-col">
      {/* Top Bar Contract (3 zones, single row) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#1E184A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => handleNavLink(e, '/')}
            className="flex items-center shrink-0 whitespace-nowrap"
          >
            <img
              src="/assets/aistudio/mega_9f4bc9ae.png"
              alt="Megaflood"
              className="h-9 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#1E184A]/75">
            <a
              href="/"
              onClick={(e) => handleNavLink(e, '/')}
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              Catálogo Geral
            </a>
            <a
              href="/cartao-de-visita-atibaia.html"
              onClick={(e) => handleNavLink(e, '/cartao-de-visita-atibaia.html')}
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              Gráfica Atibaia
            </a>
            <a
              href="/criacao-de-sites-atibaia.html"
              onClick={(e) => handleNavLink(e, '/criacao-de-sites-atibaia.html')}
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              Sites & IA
            </a>
            <a
              href="/ia-para-empresas-atibaia.html"
              onClick={(e) => handleNavLink(e, '/ia-para-empresas-atibaia.html')}
              className="hover:text-[#B91345] transition-colors whitespace-nowrap shrink-0"
            >
              IA Empresas
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => (user.role === 'admin' ? onOpenAdmin() : onNavigate('/'))}
                className="px-4 py-2 rounded-xl bg-[#1E184A] text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold whitespace-nowrap shrink-0"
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

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#1E184A]/10 bg-white px-4 py-3 space-y-1">
            <a
              href="/"
              onClick={(e) => handleNavLink(e, '/')}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-[#1E184A]"
            >
              Início & Catálogo
            </a>
            <a
              href="/cartao-de-visita-atibaia.html"
              onClick={(e) => handleNavLink(e, '/cartao-de-visita-atibaia.html')}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-[#1E184A]"
            >
              Gráfica em Atibaia
            </a>
            <a
              href="/criacao-de-sites-atibaia.html"
              onClick={(e) => handleNavLink(e, '/criacao-de-sites-atibaia.html')}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-[#1E184A]"
            >
              Sites, Sistemas e IA
            </a>
            <a
              href="/ia-para-empresas-atibaia.html"
              onClick={(e) => handleNavLink(e, '/ia-para-empresas-atibaia.html')}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-[#1E184A]"
            >
              IA para Empresas
            </a>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Semantic Breadcrumb + Hero Section */}
        <section className="bg-white border-b border-[#1E184A]/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs text-[#1E184A]/55 mb-6 flex-wrap"
            >
              <a
                href="/"
                onClick={(e) => handleNavLink(e, '/')}
                className="hover:text-[#B91345] inline-flex items-center gap-1 font-medium"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Início
              </a>
              <span aria-hidden="true">/</span>
              <span>
                {page.group === 'grafica' ? 'Gráfica em Atibaia' : 'Soluções Digitais em Atibaia'}
              </span>
              <span aria-hidden="true">/</span>
              <span className="text-[#1E184A] font-semibold">{page.navLabel}</span>
            </nav>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-semibold text-[#B91345] mb-2">{page.kicker}</p>
                <h1
                  className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#1E184A] tracking-tight leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  {page.h1}
                </h1>
                <p className="mt-4 text-base text-[#1E184A]/70 leading-relaxed max-w-2xl">
                  {page.heroSummary}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href={page.group === 'grafica' ? '#opcoes-impressao' : '#orcamento-projeto'}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {page.group === 'grafica' ? 'Ver Valores e Pedir Online' : 'Solicitar Orçamento no WhatsApp'}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="/"
                    onClick={(e) => handleNavLink(e, '/')}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#F8F7FA] hover:bg-[#1E184A]/8 text-[#1E184A] text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    Ver Loja Completa
                  </a>
                </div>

                <div className="mt-8 pt-6 border-t border-[#1E184A]/10 flex flex-wrap items-center gap-6 text-xs text-[#1E184A]/65">
                  <div>
                    <span className="font-bold text-[#1E184A] block text-sm">{page.turnaround}</span>
                    <span>Prazo estimado</span>
                  </div>
                  {page.servicePriceFrom && (
                    <div>
                      <span className="font-bold text-[#B91345] block text-sm">
                        {page.servicePriceFrom}
                      </span>
                      <span>Investimento</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#B91345]" />
                    <span>Atibaia, Bragança Paulista e Região</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-[#1E184A]/10 bg-[#F3F1F7]">
                  <img
                    src={page.heroImage}
                    alt={page.heroImageAlt}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Differentials / Deliverables */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {page.deliverables.map((item, idx) => (
              <div
                key={item.title}
                className="bg-white rounded-2xl border border-[#1E184A]/10 p-6"
              >
                <p className="text-xs font-mono font-bold text-[#B91345] mb-2">
                  0{idx + 1}.
                </p>
                <h2 className="text-base font-bold text-[#1E184A]">{item.title}</h2>
                <p className="text-sm text-[#1E184A]/65 mt-2 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Primary Action Area: Live Futura CSV Catalog (Gráfica) OR Direct CRM Quote Form (Digital & IA) */}
        {page.group === 'grafica' ? (
          <section id="opcoes-impressao" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-[#1E184A] tracking-tight">
                Opções Disponíveis para {page.navLabel} em Atibaia
              </h2>
              <p className="text-sm text-[#1E184A]/65 mt-1">
                Preços atualizados direto da nossa tabela · Confirmação e acompanhamento em tempo real pelo WhatsApp.
              </p>
            </div>

            {loadingProducts ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-64 rounded-2xl bg-white border border-[#1E184A]/10 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {matchingProducts.map((product) => {
                  const pts = Math.round(product.salePrice * loyaltyPointsPerReal);
                  return (
                    <article
                      key={product.id}
                      className="bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-[#F3F1F7] overflow-hidden">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="p-5 flex flex-col flex-1">
                        <div className="text-xs text-[#1E184A]/55 font-medium flex items-center gap-1.5">
                          <span>{product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {product.quantity.toLocaleString('pt-BR')} un.
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{product.productionDays} dias</span>
                        </div>
                        <h3 className="text-base font-bold text-[#1E184A] mt-2">{product.name}</h3>
                        <p className="text-xs text-[#1E184A]/65 mt-1">
                          {product.format} · {product.paper} · {product.finish}
                        </p>
                        <div className="mt-auto pt-4 flex items-end justify-between border-t border-[#1E184A]/8">
                          <div>
                            <p className="text-xs text-[#B91345] font-medium tabular-nums">
                              +{pts} pts Clube Megaflood
                            </p>
                            <p className="text-xl font-extrabold font-mono tabular-nums text-[#1E184A]">
                              {formatBRL(product.salePrice)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProduct(product);
                              const minLots =
                                product.salePrice < storeRules.minOrderValue
                                  ? Math.ceil(storeRules.minOrderValue / product.salePrice)
                                  : 1;
                              setLots(minLots);
                              setDeliveryMethod('retirada');
                              setDeliveryAddress('');
                              setConfirmedOrder(null);
                              setOrderError(null);
                            }}
                            className="px-4 py-2.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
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
        ) : (
          <section id="orcamento-projeto" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
            <div className="bg-[#1E184A] text-white rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-semibold text-[#F6C5D7]">
                  Formulário de Cotação · Megaflood Digital Atibaia
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Solicite sua cotação personalizada para {page.navLabel}
                </h2>
                <p className="text-sm text-white/75 leading-relaxed">
                  Preencha os detalhes do seu projeto ao lado. Sua cotação é salva diretamente no painel Megaflood para analisarmos o escopo e enviar o orçamento fechado no seu WhatsApp.
                </p>
                <ul className="space-y-2 text-xs text-white/85 pt-2">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#F6C5D7] shrink-0" />
                    <span>Análise técnica individual sem compromisso</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#F6C5D7] shrink-0" />
                    <span>SEO estruturado para a primeira página do Google</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#F6C5D7] shrink-0" />
                    <span>Integração nativa com WhatsApp, IA OpenAI e CRM</span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-7 bg-white text-[#1E184A] rounded-2xl p-6">
                {createdQuote ? (
                  <div className="py-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <p className="text-xs font-mono font-bold text-[#B91345]">
                      Protocolo {createdQuote.quoteNumber}
                    </p>
                    <h3 className="text-lg font-bold">Cotação registrada com sucesso!</h3>
                    <p className="text-xs text-[#1E184A]/65 max-w-md mx-auto leading-relaxed">
                      Recebemos seu briefing de <strong>{createdQuote.serviceType}</strong> e enviamos a confirmação no seu WhatsApp. Nossa equipe fará a cotação e retornará em breve!
                    </p>
                    <button
                      type="button"
                      onClick={() => setCreatedQuote(null)}
                      className="px-4 py-2 rounded-xl bg-[#1E184A] text-white text-xs font-semibold"
                    >
                      Enviar outra cotação
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitQuote} className="space-y-4">
                    <h3 className="text-base font-bold text-[#1E184A]">
                      Briefing para Cotação — {page.navLabel}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          Seu nome *
                        </label>
                        <input
                          type="text"
                          required
                          value={leadName}
                          onChange={(e) => setLeadName(e.target.value)}
                          placeholder="Nome completo"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          WhatsApp com DDD *
                        </label>
                        <input
                          type="tel"
                          required
                          value={leadPhone}
                          onChange={(e) => setLeadPhone(e.target.value)}
                          placeholder="(11) 99999-9999"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          Empresa / Segmento
                        </label>
                        <input
                          type="text"
                          value={leadCompany}
                          onChange={(e) => setLeadCompany(e.target.value)}
                          placeholder="Ex: Clínica, Loja, Escritório..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          E-mail (opcional)
                        </label>
                        <input
                          type="email"
                          value={leadEmail}
                          onChange={(e) => setLeadEmail(e.target.value)}
                          placeholder="contato@empresa.com.br"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          Faixa de investimento prevista
                        </label>
                        <select
                          value={budgetRange}
                          onChange={(e) => setBudgetRange(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 bg-white focus:outline-none focus:border-[#B91345]"
                        >
                          <option value="Até R$ 1.500">Até R$ 1.500</option>
                          <option value="R$ 1.500 a R$ 3.000">R$ 1.500 a R$ 3.000</option>
                          <option value="R$ 3.000 a R$ 6.000">R$ 3.000 a R$ 6.000</option>
                          <option value="Acima de R$ 6.000">Acima de R$ 6.000</option>
                          <option value="Quero recomendação">A definir / Quero recomendação</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                          Prazo desejado
                        </label>
                        <select
                          value={desiredDeadline}
                          onChange={(e) => setDesiredDeadline(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 bg-white focus:outline-none focus:border-[#B91345]"
                        >
                          <option value="Urgente (até 7 dias)">Urgente (até 7 dias)</option>
                          <option value="15 a 30 dias">15 a 30 dias</option>
                          <option value="30 a 60 dias">30 a 60 dias</option>
                          <option value="Flexível">Flexível</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                        Recursos desejados no projeto
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(DIGITAL_FEATURE_OPTIONS[page.path] || DIGITAL_FEATURE_OPTIONS['/criacao-de-sites-atibaia.html']).map(
                          (feat) => {
                            const checked = selectedFeatures.includes(feat);
                            return (
                              <label
                                key={feat}
                                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-[#FCE7EF]/60 border-[#B91345] text-[#1E184A] font-semibold'
                                    : 'bg-[#F8F7FA] border-[#1E184A]/10 text-[#1E184A]/75'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleFeature(feat)}
                                  className="accent-[#B91345]"
                                />
                                <span>{feat}</span>
                              </label>
                            );
                          }
                        )}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#1E184A]/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasDomain}
                        onChange={(e) => setHasDomain(e.target.checked)}
                        className="accent-[#B91345]"
                      />
                      <span>Já possuo domínio (.com.br) ou hospedagem contratada</span>
                    </label>

                    <div>
                      <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                        Descreva os objetivos e detalhes do projeto *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={leadDetails}
                        onChange={(e) => setLeadDetails(e.target.value)}
                        placeholder="Ex: Quero um site novo para minha clínica em Atibaia integrado ao WhatsApp, com foco em aparecer no Google..."
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                      />
                    </div>
                    {leadError && (
                      <p className="text-xs font-medium text-rose-600">{leadError}</p>
                    )}
                    <button
                      type="submit"
                      disabled={submittingLead}
                      className="w-full py-3 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" />
                      {submittingLead ? 'Enviando cotação...' : 'Enviar Formulário de Cotação'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        )}

        {/* FAQ Section (matches FAQPage Schema.org JSON-LD for Google Rich Snippets) */}
        <section className="bg-white border-t border-[#1E184A]/10 py-14">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-[#1E184A] tracking-tight">
              Perguntas Frequentes sobre {page.navLabel} em Atibaia
            </h2>
            <div className="mt-6 divide-y divide-[#1E184A]/10 border-t border-b border-[#1E184A]/10">
              {page.faqs.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={faq.question} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left"
                    >
                      <h3 className="text-sm sm:text-base font-bold text-[#1E184A]">
                        {faq.question}
                      </h3>
                      <ChevronDown
                        className={`w-4 h-4 text-[#B91345] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2.5 text-sm text-[#1E184A]/70 leading-relaxed">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Internal Linking Matrix for SEO Authority Flow */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h2 className="text-lg font-bold text-[#1E184A] mb-5">
            Outros Serviços Megaflood em Atibaia
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedPages.map((rel) => (
              <a
                key={rel.path}
                href={rel.path}
                onClick={(e) => handleNavLink(e, rel.path)}
                className="group bg-white rounded-2xl border border-[#1E184A]/10 p-5 hover:border-[#B91345]/45 transition-colors flex flex-col justify-between"
              >
                <div>
                  <p className="text-[11px] font-semibold text-[#B91345]">
                    {rel.group === 'grafica' ? 'Gráfica Atibaia' : 'Digital & IA'}
                  </p>
                  <h3 className="text-sm font-bold text-[#1E184A] mt-1 group-hover:text-[#B91345] transition-colors">
                    {rel.navLabel} em Atibaia
                  </h3>
                  <p className="text-xs text-[#1E184A]/60 mt-1.5 line-clamp-2">
                    {rel.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1E184A]">
                  Explorar
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </a>
            ))}
          </div>
        </section>
      </main>

      <SeoFooter onNavigate={onNavigate} />

      {/* Quick Order Drawer for Print SEO Pages */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#151036]/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="px-6 py-5 border-b border-[#1E184A]/10 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#B91345]">{selectedProduct.category}</p>
                <h3 className="text-base font-bold text-[#1E184A]">
                  {confirmedOrder ? 'Pedido Confirmado' : selectedProduct.name}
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
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1">
                  <p className="font-bold text-sm">Pedido {confirmedOrder.orderNumber} confirmado!</p>
                  <p>
                    Notificação automática enviada no seu WhatsApp. Você acumulou +{confirmedOrder.pointsEarned} pts no Clube Megaflood.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProduct(null);
                    onNavigate('/');
                  }}
                  className="w-full py-3 rounded-xl bg-[#1E184A] text-white text-xs font-semibold"
                >
                  Acompanhar pedido na página inicial
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitOrder} className="p-6 space-y-4 flex-1 flex flex-col">
                <div className="p-4 rounded-xl bg-[#F8F7FA] flex items-center justify-between">
                  <div className="text-xs">
                    <p className="font-bold text-[#1E184A]">
                      Lotes ({(selectedProduct.quantity * lots).toLocaleString('pt-BR')} un.) · {storeRules.defaultDeliveryDays} dias úteis
                    </p>
                    <p className="text-[#1E184A]/60 font-mono">
                      Subtotal: {formatBRL(quickSubtotal)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLots((v) => Math.max(1, v - 1))}
                      className="w-8 h-8 rounded-lg bg-white border border-[#1E184A]/15 font-bold"
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-mono font-bold">{lots}</span>
                    <button
                      type="button"
                      onClick={() => setLots((v) => Math.min(20, v + 1))}
                      className="w-8 h-8 rounded-lg bg-white border border-[#1E184A]/15 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                {quickBelowMin && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
                    Pedido mínimo: <strong>{formatBRL(storeRules.minOrderValue)}</strong>. Aumente os lotes para continuar.
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('retirada')}
                      className={`py-2 px-3 rounded-lg border ${
                        deliveryMethod === 'retirada'
                          ? 'bg-[#1E184A] text-white border-[#1E184A]'
                          : 'bg-white text-[#1E184A] border-[#1E184A]/15'
                      }`}
                    >
                      Retirada Grátis
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('entrega')}
                      className={`py-2 px-3 rounded-lg border ${
                        deliveryMethod === 'entrega'
                          ? 'bg-[#1E184A] text-white border-[#1E184A]'
                          : 'bg-white text-[#1E184A] border-[#1E184A]/15'
                      }`}
                    >
                      Entrega / Motoboy
                    </button>
                  </div>

                  {deliveryMethod === 'retirada' ? (
                    <select
                      value={selectedPickupId}
                      onChange={(e) => setSelectedPickupId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#1E184A]/15 bg-white"
                    >
                      {pickupPoints.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.city}/{pt.state} — {pt.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="space-y-2">
                      <select
                        value={selectedZoneId}
                        onChange={(e) => setSelectedZoneId(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-[#1E184A]/15 bg-white"
                      >
                        {shippingZones.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name} — {z.fee === 0 ? 'GRÁTIS' : formatBRL(z.fee)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required={deliveryMethod === 'entrega'}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Rua, número, bairro e cidade"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-[#1E184A]/15 bg-white"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">Seu nome</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">WhatsApp com DDD</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">Observações da arte</label>
                  <textarea
                    rows={2}
                    value={artworkNote}
                    onChange={(e) => setArtworkNote(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#1E184A]/15"
                  />
                </div>

                {orderError && <p className="text-xs text-rose-600 font-medium">{orderError}</p>}

                <button
                  type="submit"
                  disabled={submittingOrder || quickBelowMin}
                  className="mt-auto w-full py-3 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-bold disabled:opacity-50"
                >
                  {submittingOrder ? 'Finalizando...' : `Confirmar Pedido (${formatBRL(quickTotal)})`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
