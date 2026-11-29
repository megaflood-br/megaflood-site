export type SeoPageGroup = 'home' | 'grafica' | 'digital';

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface SeoDeliverable {
  title: string;
  description: string;
}

export interface SeoPageConfig {
  path: string;
  priority: string;
  lastmod: string;
  group: SeoPageGroup;
  navLabel: string;
  title: string;
  description: string;
  keywords: string;
  h1: string;
  kicker: string;
  heroSummary: string;
  heroImage: string;
  heroImageAlt: string;
  catalogFilterKeywords?: string[];
  servicePriceFrom?: string;
  turnaround: string;
  deliverables: SeoDeliverable[];
  faqs: SeoFaqItem[];
  relatedPaths: string[];
}

export const SITE_ORIGIN = 'https://megaflood.com.br';
export const SITE_NAME = 'Megaflood';
export const SITE_LOGO_URL = '/assets/aistudio/mega_9f4bc9ae.png';
export const HERO_DEFAULT_IMAGE = '/src/assets/images/hero_print_studio_1795915260718.jpg';

const IMG_CARDS = '/src/assets/images/product_business_cards_1795915262113.jpg';
const IMG_FLYERS = '/src/assets/images/product_flyers_brochures_1795915260232.jpg';
const IMG_STICKERS = '/src/assets/images/product_vinyl_stickers_1795915261871.jpg';
const IMG_PACKAGING = '/src/assets/images/product_banners_packaging_1795915264388.jpg';

export const SEO_PAGES: SeoPageConfig[] = [
  {
    path: '/',
    priority: '1.00',
    lastmod: '2026-02-03',
    group: 'home',
    navLabel: 'Início',
    title: 'Megaflood — Gráfica Online, Sites e IA em Atibaia',
    description:
      'Gráfica online em Atibaia com cartões de visita, panfletos, banners, adesivos, criação de sites, landing pages, sistemas e IA para empresas.',
    keywords:
      'gráfica atibaia, gráfica online atibaia, cartão de visita atibaia, criação de sites atibaia, ia para empresas atibaia, megaflood',
    h1: 'Impressos de alto padrão com entrega ágil e rastreio em tempo real.',
    kicker: 'Megaflood Atibaia · Gráfica Online & Soluções Digitais',
    heroSummary:
      'Impressos profissionais com tabela atualizada, acompanhamento via WhatsApp, clube de fidelidade e soluções digitais sob medida em Atibaia.',
    heroImage: HERO_DEFAULT_IMAGE,
    heroImageAlt: 'Impressos gráficos profissionais Megaflood em Atibaia',
    turnaround: '7 dias úteis',
    deliverables: [],
    faqs: [
      {
        question: 'Qual o prazo de entrega e como funciona o frete em Atibaia?',
        answer:
          'O prazo padrão para impressos é de 7 dias úteis (produção na gráfica parceira em São Paulo + transporte). O pedido mínimo é de R$ 50,00. Entregamos grátis em bairros próximos até 5 km em Atibaia; acima disso há opção de motoboy/frete regional ou retirada gratuita em nossos pontos de retirada em Atibaia, Bragança Paulista, Mairiporã e Jarinu.',
      },
      {
        question: 'Como funciona o Clube Megaflood de pontos de fidelidade?',
        answer:
          'Cada pedido gera pontos automaticamente conforme seu nível (Bronze até Diamante 2x), que podem ser trocados por descontos reais nas próximas compras. Você também acessa sua conta sem e-mail usando apenas um código enviado na hora pelo WhatsApp.',
      },
    ],
    relatedPaths: [
      '/cartao-de-visita-atibaia.html',
      '/panfletos-atibaia.html',
      '/criacao-de-sites-atibaia.html',
      '/ia-para-empresas-atibaia.html',
    ],
  },
  {
    path: '/cartao-de-visita-atibaia.html',
    priority: '0.80',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Cartão de Visita',
    title: 'Cartão de Visita em Atibaia | Gráfica Megaflood',
    description:
      'Faça cartão de visita em Atibaia com Couchê 300g, laminação fosca, verniz localizado e entrega ágil. Peça online e acompanhe pelo WhatsApp.',
    keywords:
      'cartão de visita atibaia, gráfica cartão de visita atibaia, cartão couchê 300g verniz localizado atibaia',
    h1: 'Cartão de Visita em Atibaia com Acabamento Premium',
    kicker: 'Gráfica em Atibaia · Papelaria Corporativa',
    heroSummary:
      'Impressão offset e digital em Couchê 250g e 300g, laminação fosca, verniz UV localizado e cantos arredondados para destacar sua marca no primeiro contato.',
    heroImage: IMG_CARDS,
    heroImageAlt: 'Cartões de visita Couchê 300g com verniz localizado em Atibaia',
    catalogFilterKeywords: ['cartão', 'cartao', 'visita'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Papel Couchê 300g de Alta Rigidez',
        description: 'Fidelidade cromática CMYK e toque encorpado que transmite autoridade para sua empresa.',
      },
      {
        title: 'Laminação Fosca e Verniz Localizado',
        description: 'Destaque brilhante sobre logotipo ou detalhes estratégicos com proteção contra desgaste.',
      },
      {
        title: 'Conferência Técnica de Arte',
        description: 'Revisamos sangria, margens de segurança e resolução antes de liberar a chapa na gráfica.',
      },
    ],
    faqs: [
      {
        question: 'Qual o pedido mínimo para cartão de visita em Atibaia?',
        answer:
          'O pedido mínimo na Megaflood é de R$ 50,00 por pedido, com tiragens a partir de 500 e 1.000 unidades no formato padrão 9x5 cm.',
      },
      {
        question: 'Vocês conferem a arte antes de imprimir?',
        answer:
          'Sim. Todo pedido passa pela etapa de Arte em Análise e você recebe a confirmação direta pelo WhatsApp antes de entrar em produção.',
      },
      {
        question: 'Qual o prazo de entrega em Atibaia e como retirar?',
        answer:
          'Nosso prazo padrão é de 7 dias úteis (produção na gráfica em São Paulo + transporte). Entrega grátis até 5 km em Atibaia, motoboy para regiões mais distantes ou retirada gratuita em pontos de retirada em Atibaia e outras cidades.',
      },
    ],
    relatedPaths: [
      '/panfletos-atibaia.html',
      '/pastas-atibaia.html',
      '/adesivos-atibaia.html',
      '/criacao-de-sites-atibaia.html',
    ],
  },
  {
    path: '/panfletos-atibaia.html',
    priority: '0.80',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Panfletos e Folders',
    title: 'Panfletos e Folders em Atibaia | Gráfica Megaflood',
    description:
      'Impressão de panfletos, flyers e folders em Atibaia com Couchê 115g e 150g, cores vivas e tiragens econômicas. Solicite online com pontos fidelidade.',
    keywords:
      'panfletos atibaia, flyers atibaia, folders 2 dobras atibaia, impressão de panfletos atibaia',
    h1: 'Panfletos, Flyers e Folders em Atibaia com Alta Tiragem',
    kicker: 'Gráfica em Atibaia · Divulgação Local',
    heroSummary:
      'Divulgue promoções, cardápios e eventos em Atibaia com panfletos A6, A5 e folders dobrados em papel Couchê brilho de alta definição.',
    heroImage: IMG_FLYERS,
    heroImageAlt: 'Panfletos e folders dobrados impressos pela Megaflood em Atibaia',
    catalogFilterKeywords: ['panfleto', 'folder', 'flyer'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Formatos A6, A5 e A4 Dobrado',
        description: 'Opções 4x0 ou 4x4 (frente e verso colorido) com 1 ou 2 dobras paralelas de precisão.',
      },
      {
        title: 'Custo-Benefício para Campanhas Locais',
        description: 'Tabela atualizada em tempo real para tiragens de 1.000, 2.500 e 5.000 unidades.',
      },
      {
        title: 'Reposição Recorrente Facilitada',
        description: 'Ideal para restaurantes, delivery, comércios e clínicas com campanhas mensais em Atibaia.',
      },
    ],
    faqs: [
      {
        question: 'Qual o melhor papel para panfletos promocionais?',
        answer:
          'O Couchê Brilho 115g é o mais procurado por unir excelente nitidez fotográfica com ótimo custo por milheiro. Para folders com dobra, recomendamos Couchê 150g.',
      },
      {
        question: 'Posso comprar pacotes mensais de panfletos?',
        answer:
          'Sim. Oferecemos controle recorrente no CRM com aviso automático pelo WhatsApp para nunca faltar material na sua loja.',
      },
    ],
    relatedPaths: [
      '/cartao-de-visita-atibaia.html',
      '/banners-atibaia.html',
      '/adesivos-atibaia.html',
      '/landing-page-atibaia.html',
    ],
  },
  {
    path: '/banners-atibaia.html',
    priority: '0.80',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Banners e Lonas',
    title: 'Banners e Lonas em Atibaia | Comunicação Visual Megaflood',
    description:
      'Banners em lona 440g com bastão, corda ou ilhós em Atibaia. Impressão digital de alta resistência para fachadas, lojas e eventos.',
    keywords:
      'banners atibaia, impressão de banner atibaia, lona 440g atibaia, comunicação visual atibaia',
    h1: 'Banners e Lonas Personalizadas em Atibaia',
    kicker: 'Comunicação Visual em Atibaia · Grandes Formatos',
    heroSummary:
      'Impressão digital de alta resolução em lona 440g brilho ou fosca com acabamento em bastão e ponteira ou ilhós metálicos reforçados para uso interno e externo.',
    heroImage: IMG_PACKAGING,
    heroImageAlt: 'Banners e materiais promocionais impressos em Atibaia pela Megaflood',
    catalogFilterKeywords: ['banner', 'lona'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Lona 440g Resistente ao Sol e Chuva',
        description: 'Tintas eco-solventes de longa durabilidade ideais para frentes de loja e eventos externos.',
      },
      {
        title: 'Acabamento Pronto para Instalar',
        description: 'Escolha entre bastão com ponteira e corda ou bainha com ilhós reforçados.',
      },
      {
        title: 'Tamanhos Padrão e Sob Medida',
        description: 'Desde 60x90 cm e 80x120 cm até grandes lonas promocionais para fachadas em Atibaia.',
      },
    ],
    faqs: [
      {
        question: 'O banner já vem com bastão e corda para pendurar?',
        answer:
          'Sim. Todos os banners tradicionais já incluem acabamento com bastão, ponteiras e corda, ou opção de ilhós caso vá fixar em grades e muros.',
      },
      {
        question: 'Posso usar o banner em área externa sob sol e chuva?',
        answer:
          'Sim. Utilizamos lona 440g e impressão resistente a intempéries, mantendo a nitidez das cores mesmo em fachadas externas.',
      },
    ],
    relatedPaths: [
      '/windbanner-atibaia.html',
      '/adesivos-atibaia.html',
      '/panfletos-atibaia.html',
      '/cartao-de-visita-atibaia.html',
    ],
  },
  {
    path: '/adesivos-atibaia.html',
    priority: '0.80',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Adesivos e Rótulos',
    title: 'Adesivos e Rótulos Personalizados em Atibaia | Megaflood',
    description:
      'Adesivos em vinil à prova d’água, cartelas A4 com meio-corte e rótulos personalizados em Atibaia. Peça online com produção rápida.',
    keywords:
      'adesivos atibaia, rótulos personalizados atibaia, adesivo vinil recorte eletrônico atibaia, cartela adesivo a4',
    h1: 'Adesivos Vinil e Rótulos Personalizados em Atibaia',
    kicker: 'Gráfica em Atibaia · Embalagens e Rótulos',
    heroSummary:
      'Adesivos em vinil brilho, fosco ou transparente com recorte eletrônico (meio-corte) no formato exato do seu logotipo para potes, cosméticos, delivery e brindes.',
    heroImage: IMG_STICKERS,
    heroImageAlt: 'Adesivos em vinil com meio-corte eletrônico impressos em Atibaia',
    catalogFilterKeywords: ['adesivo', 'rótulo', 'rotulo', 'vinil', 'cartela'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Vinil à Prova d’Água e Refrigeração',
        description: 'Ideal para garrafas, marmitex, cosméticos, geladeiras e produtos artesanais.',
      },
      {
        title: 'Meio-Corte Eletrônico de Precisão',
        description: 'Redondos, quadrados ou corte especial no contorno da arte, prontos para destacar e colar.',
      },
      {
        title: 'Cartelas A4 Expressas',
        description: 'Produção ágil para pequenas e médias tiragens sob demanda em Atibaia.',
      },
    ],
    faqs: [
      {
        question: 'Os adesivos em vinil resistem à água e freezer?',
        answer:
          'Sim. Nossos adesivos em vinil 120g possuem cola de alta aderência e tinta resistente à umidade, perfeitos para embalagens refrigeradas.',
      },
      {
        question: 'Vocês fazem cartelas A4 com vários adesivos recortados?',
        answer:
          'Sim, produzimos cartelas A4 com meio-corte eletrônico em prazos rápidos, inclusive kits de 10 folhas com excelente valor.',
      },
    ],
    relatedPaths: [
      '/tags-atibaia.html',
      '/banners-atibaia.html',
      '/cartao-de-visita-atibaia.html',
      '/panfletos-atibaia.html',
    ],
  },
  {
    path: '/windbanner-atibaia.html',
    priority: '0.80',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Windbanner',
    title: 'Windbanner Personalizado em Atibaia | Gráfica Megaflood',
    description:
      'Compre Windbanner (Flag Banner) completo com tecido dupla face, haste e base em Atibaia. Destaque sua loja, evento ou ponto de venda.',
    keywords:
      'windbanner atibaia, flag banner atibaia, bandeira personalizada loja atibaia, wind banner completo',
    h1: 'Windbanner Personalizado em Atibaia — Kit Completo',
    kicker: 'Comunicação Visual em Atibaia · Alto Impacto de Rua',
    heroSummary:
      'Atraia olhares a metros de distância com Windbanners em tecido poliéster sublimado dupla face, haste desmontável e base estável para calçadas, feiras e inaugurações.',
    heroImage: IMG_PACKAGING,
    heroImageAlt: 'Windbanner personalizado completo para lojas e eventos em Atibaia',
    catalogFilterKeywords: ['windbanner', 'wind banner', 'flag'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Tecido Dupla Face Sublimado',
        description: 'Cores vivas dos dois lados, lavável e leve para movimentar naturalmente com o vento.',
      },
      {
        title: 'Estrutura Completa (Haste + Base)',
        description: 'Fácil de montar, transportar no porta-malas e encher com água ou areia para máxima estabilidade.',
      },
      {
        title: 'Modelos Faca, Pena e Gota',
        description: 'Tamanhos P, M e G (até 3 metros) pensados para pontos comerciais e avenidas de Atibaia.',
      },
    ],
    faqs: [
      {
        question: 'O Windbanner já vem com haste e base?',
        answer:
          'Sim. Oferecemos o kit completo (bandeira personalizada dupla face + haste desmontável + base preenchível) e também a reposição somente do tecido.',
      },
      {
        question: 'Quanto tempo dura a impressão do Windbanner?',
        answer:
          'A sublimação em tecido garante cores nítidas que não descascam e podem ser lavadas quando necessário.',
      },
    ],
    relatedPaths: [
      '/banners-atibaia.html',
      '/panfletos-atibaia.html',
      '/adesivos-atibaia.html',
      '/landing-page-atibaia.html',
    ],
  },
  {
    path: '/pastas-atibaia.html',
    priority: '0.70',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Pastas Personalizadas',
    title: 'Pastas Personalizadas em Atibaia | Gráfica Megaflood',
    description:
      'Pastas corporativas com bolsa ou orelha em papel Triplex 300g em Atibaia. Valorize propostas comerciais, contratos e entregas de clínicas.',
    keywords:
      'pastas personalizadas atibaia, pasta com bolsa atibaia, pasta com orelha gráfica atibaia, papelaria corporativa',
    h1: 'Pastas Corporativas Personalizadas em Atibaia',
    kicker: 'Papelaria Corporativa · Apresentação Profissional',
    heroSummary:
      'Entregue propostas comerciais, exames e contratos em pastas personalizadas com bolsa ou orelha, corte e vinco preciso e laminação fosca ou brilho.',
    heroImage: IMG_PACKAGING,
    heroImageAlt: 'Pastas corporativas personalizadas em papel 300g em Atibaia',
    catalogFilterKeywords: ['pasta', 'pastas'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Papel Supremo / Triplex 300g',
        description: 'Estrutura firme no formato fechado 22x31 cm, ideal para comportar folhas A4 sem amassar.',
      },
      {
        title: 'Modelos com Orelha ou Bolsa Colada',
        description: 'Inclui encaixe interno para cartão de visita para manter seus contatos sempre visíveis.',
      },
      {
        title: 'Acabamento Premium',
        description: 'Opções de laminação fosca, verniz total ou verniz localizado na capa.',
      },
    ],
    faqs: [
      {
        question: 'Qual a diferença entre pasta com orelha e pasta com bolsa?',
        answer:
          'A pasta com orelha possui abas dobradas que seguram as folhas sem colagem (mais econômica). A pasta com bolsa tem bolso interno colado, ideal para maior volume de documentos.',
      },
    ],
    relatedPaths: [
      '/cartao-de-visita-atibaia.html',
      '/blocos-atibaia.html',
      '/tags-atibaia.html',
      '/criacao-de-sites-atibaia.html',
    ],
  },
  {
    path: '/blocos-atibaia.html',
    priority: '0.70',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Blocos e Receituários',
    title: 'Blocos e Receituários em Atibaia | Gráfica Megaflood',
    description:
      'Impressão de blocos de anotações, receituários médicos e pedidos carbonados em Atibaia. Papel Offset 75g ou 90g com acabamento colado.',
    keywords:
      'blocos personalizados atibaia, receituário médico atibaia, talão de pedido atibaia, blocos de anotações',
    h1: 'Blocos Personalizados, Receituários e Talões em Atibaia',
    kicker: 'Papelaria Corporativa · Clínicas e Comércios',
    heroSummary:
      'Blocos de anotações, receituários clínicos, ordens de serviço e blocos de orçamento em papel Offset 90g com 50 ou 100 folhas coladas na cabeça.',
    heroImage: IMG_FLYERS,
    heroImageAlt: 'Blocos personalizados e receituários impressos pela Megaflood em Atibaia',
    catalogFilterKeywords: ['bloco', 'receituário', 'receituario', 'talão'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Papel Offset 90g Ideal para Escrita',
        description: 'Superfície fosca que aceita caneta esferográfica e carimbo sem borrar.',
      },
      {
        title: 'Formatos 15x21 cm (A5) e 10x15 cm',
        description: 'Blocos de 50 ou 100 folhas com capa protetora e base rígida em cartão.',
      },
      {
        title: 'Identidade Visual Completa',
        description: 'Perfeito para consultórios, escritórios de advocacia, clínicas odontológicas e vendas.',
      },
    ],
    faqs: [
      {
        question: 'Vocês imprimem receituários para médicos, dentistas e veterinários?',
        answer:
          'Sim. Produzimos receituários simples e de controle especial em papel Offset 90g nos formatos A5 e A4 com acabamento impecável.',
      },
    ],
    relatedPaths: [
      '/pastas-atibaia.html',
      '/cartao-de-visita-atibaia.html',
      '/adesivos-atibaia.html',
      '/sistemas-atibaia.html',
    ],
  },
  {
    path: '/tags-atibaia.html',
    priority: '0.70',
    lastmod: '2026-02-03',
    group: 'grafica',
    navLabel: 'Tags Personalizadas',
    title: 'Tags Personalizadas com Furo em Atibaia | Gráfica Megaflood',
    description:
      'Tags personalizadas em Couchê 300g ou Kraft com furo 4mm em Atibaia para roupas, joias, presentes e embalagens. Peça online agora.',
    keywords:
      'tags personalizadas atibaia, etiqueta tag roupas atibaia, tag com furo couchê 300g, embalagens atibaia',
    h1: 'Tags Personalizadas com Furo em Atibaia',
    kicker: 'Gráfica em Atibaia · Moda, Presentes e Varejo',
    heroSummary:
      'Valorize suas peças de vestuário, doces artesanais e embalagens com tags em Couchê 300g, laminação fosca e furo 4mm pronto para cordão ou pino.',
    heroImage: IMG_PACKAGING,
    heroImageAlt: 'Tags personalizadas e embalagens impressas em Atibaia pela Megaflood',
    catalogFilterKeywords: ['tag', 'sacola', 'caixa', 'embalagem'],
    turnaround: '7 dias úteis',
    deliverables: [
      {
        title: 'Furo 4mm e Corte Reto ou Especial',
        description: 'Prontas para aplicar em roupas, sacolas, buquês e kits corporativos.',
      },
      {
        title: 'Frente e Verso Colorido (4x4)',
        description: 'Inclua espaço para preço, tamanho, QR Code do Instagram ou instruções de cuidado.',
      },
      {
        title: 'Combinação com Sacolas e Adesivos',
        description: 'Monte o kit completo de unboxing da sua loja em um único pedido na Megaflood.',
      },
    ],
    faqs: [
      {
        question: 'As tags já vêm furadas de fábrica?',
        answer:
          'Sim, todas as nossas tags de vestuário e presentes já saem com furo padrão de 4mm centralizado no topo.',
      },
    ],
    relatedPaths: [
      '/adesivos-atibaia.html',
      '/cartao-de-visita-atibaia.html',
      '/pastas-atibaia.html',
      '/criacao-de-sites-atibaia.html',
    ],
  },
  {
    path: '/criacao-de-sites-atibaia.html',
    priority: '0.90',
    lastmod: '2026-02-03',
    group: 'digital',
    navLabel: 'Criação de Sites',
    title: 'Criação de Sites em Atibaia com SEO Google | Megaflood',
    description:
      'Criação de sites profissionais, rápidos e responsivos em Atibaia focados na primeira página do Google. Peça um diagnóstico pelo WhatsApp.',
    keywords:
      'criação de sites atibaia, desenvolvimento de sites atibaia, empresa de sites atibaia, site profissional seo google',
    h1: 'Criação de Sites Profissionais em Atibaia para Ranquear no Google',
    kicker: 'Soluções Digitais Megaflood · Web & SEO Local',
    heroSummary:
      'Desenvolvemos sites institucionais, catálogos e portais ultrarrápidos com SEO técnico estruturado, Schema.org e integração direta com WhatsApp para gerar clientes todos os dias em Atibaia.',
    heroImage: HERO_DEFAULT_IMAGE,
    heroImageAlt: 'Criação de sites profissionais otimizados para SEO em Atibaia pela Megaflood',
    servicePriceFrom: 'A partir de R$ 1.890',
    turnaround: '7 a 15 dias úteis',
    deliverables: [
      {
        title: 'Arquitetura SEO Técnica Completa',
        description: 'URLs semânticas, Schema.org LocalBusiness, Sitemap XML, meta tags e desempenho mobile de ponta.',
      },
      {
        title: 'Design Exclusivo na Identidade da Sua Marca',
        description: 'Interfaces modernas e responsivas construídas sem templates pesados ou lentos.',
      },
      {
        title: 'Integração com WhatsApp, CRM e Google Analytics',
        description: 'Cada visitante se transforma em oportunidade rastreada diretamente no seu atendimento.',
      },
    ],
    faqs: [
      {
        question: 'O site já vem otimizado para aparecer na primeira página do Google?',
        answer:
          'Sim. Entregamos estrutura técnica completa de SEO on-page, dados estruturados Schema.org, velocidade otimizada e páginas específicas para os serviços e palavras-chave da sua empresa em Atibaia.',
      },
      {
        question: 'O site funciona bem no celular?',
        answer:
          'Sim, todos os projetos são desenhados com abordagem mobile-first e botões estratégicos de conversão direta para o WhatsApp.',
      },
    ],
    relatedPaths: [
      '/landing-page-atibaia.html',
      '/sistemas-atibaia.html',
      '/ia-para-empresas-atibaia.html',
      '/cartao-de-visita-atibaia.html',
    ],
  },
  {
    path: '/landing-page-atibaia.html',
    priority: '0.90',
    lastmod: '2026-02-03',
    group: 'digital',
    navLabel: 'Landing Pages',
    title: 'Landing Page de Alta Conversão em Atibaia | Megaflood',
    description:
      'Criação de Landing Pages em Atibaia para Google Ads e Meta Ads com carregamento instantâneo, copy persuasiva e integração WhatsApp.',
    keywords:
      'landing page atibaia, página de vendas atibaia, criação de landing page google ads atibaia, conversão de leads',
    h1: 'Landing Pages de Alta Conversão em Atibaia',
    kicker: 'Soluções Digitais Megaflood · Performance & Tráfego Pago',
    heroSummary:
      'Transforme cliques do Google Ads e Instagram em orçamentos reais com páginas focadas em uma única ação, carregamento em milissegundos e rastreamento de conversões.',
    heroImage: HERO_DEFAULT_IMAGE,
    heroImageAlt: 'Criação de Landing Pages de alta conversão em Atibaia pela Megaflood',
    servicePriceFrom: 'A partir de R$ 980',
    turnaround: '4 a 7 dias úteis',
    deliverables: [
      {
        title: 'Foco Total em Conversão (CRO)',
        description: 'Hierarquia persuasiva com prova social, oferta clara, quebra de objeções e CTA direto.',
      },
      {
        title: 'Velocidade Máxima para Google Ads',
        description: 'Páginas leves aumentam seu Índice de Qualidade e reduzem o custo por clique (CPC).',
      },
      {
        title: 'Pixel, Tag Manager e Captura no CRM',
        description: 'Leads enviados automaticamente para seu WhatsApp e painel administrativo.',
      },
    ],
    faqs: [
      {
        question: 'Qual a diferença entre um site institucional e uma Landing Page?',
        answer:
          'A Landing Page é uma página focada em uma oferta ou serviço específico, sem distrações, feita para maximizar a taxa de conversão de anúncios pagos e buscas locais.',
      },
      {
        question: 'Em quantos dias minha Landing Page fica no ar?',
        answer:
          'Entre 4 e 7 dias úteis após o alinhamento do briefing, pronta para rodar campanhas no Google Ads e Meta Ads.',
      },
    ],
    relatedPaths: [
      '/criacao-de-sites-atibaia.html',
      '/ia-para-empresas-atibaia.html',
      '/sistemas-atibaia.html',
      '/panfletos-atibaia.html',
    ],
  },
  {
    path: '/sistemas-atibaia.html',
    priority: '0.90',
    lastmod: '2026-02-03',
    group: 'digital',
    navLabel: 'Sistemas Sob Medida',
    title: 'Desenvolvimento de Sistemas Web em Atibaia | Megaflood',
    description:
      'Sistemas sob medida, painéis administrativos, CRM com WhatsApp e automação financeira para empresas em Atibaia. Fale com a Megaflood.',
    keywords:
      'sistemas atibaia, desenvolvimento de sistemas atibaia, sistema web sob medida, crm whatsapp atibaia, software empresarial',
    h1: 'Desenvolvimento de Sistemas Web e CRM Sob Medida em Atibaia',
    kicker: 'Engenharia de Software · Automação Operacional',
    heroSummary:
      'Elimine planilhas manuais e gargalos com sistemas web personalizados: painéis de pedidos, CRM integrado ao WhatsApp, precificação automática e controle financeiro recorrente.',
    heroImage: HERO_DEFAULT_IMAGE,
    heroImageAlt: 'Desenvolvimento de sistemas web e painéis administrativos em Atibaia',
    servicePriceFrom: 'Sob consulta personalizada',
    turnaround: '15 a 30 dias (MVP)',
    deliverables: [
      {
        title: 'Painéis Administrativos Intuitivos',
        description: 'Controle pedidos, clientes, estoque e financeiro em tempo real pelo computador ou celular.',
      },
      {
        title: 'Integração Oficial com APIs e WhatsApp',
        description: 'Notificações automáticas de status, cobranças recorrentes e webhooks com Evolution API.',
      },
      {
        title: 'Segurança e Escalabilidade',
        description: 'Autenticação robusta, banco de dados relacional e controle de permissões por equipe.',
      },
    ],
    faqs: [
      {
        question: 'Vocês desenvolvem sistemas integrados ao WhatsApp e ERP?',
        answer:
          'Sim. Criamos integrações com WhatsApp via Evolution API, importadores de planilhas CSV, gatilhos de pagamento e dashboards completos.',
      },
      {
        question: 'O sistema pode ser usado no celular pela minha equipe?',
        answer:
          'Sim, todos os sistemas web da Megaflood são responsivos e funcionam perfeitamente em smartphones, tablets e desktops.',
      },
    ],
    relatedPaths: [
      '/ia-para-empresas-atibaia.html',
      '/criacao-de-sites-atibaia.html',
      '/landing-page-atibaia.html',
      '/cartao-de-visita-atibaia.html',
    ],
  },
  {
    path: '/ia-para-empresas-atibaia.html',
    priority: '0.90',
    lastmod: '2026-02-03',
    group: 'digital',
    navLabel: 'IA para Empresas',
    title: 'IA para Empresas e Automação WhatsApp em Atibaia | Megaflood',
    description:
      'Implemente agentes de Inteligência Artificial no WhatsApp, qualificação automática de leads e automação de atendimento para empresas em Atibaia.',
    keywords:
      'ia para empresas atibaia, inteligência artificial whatsapp atibaia, automação comercial ia, chatbot ia empresas atibaia',
    h1: 'Inteligência Artificial para Empresas em Atibaia',
    kicker: 'Automação Inteligente · Atendimento 24/7',
    heroSummary:
      'Automatize atendimento no WhatsApp, qualifique leads, envie orçamentos instantâneos e recupere clientes inativos com agentes de IA treinados na rotina real da sua empresa.',
    heroImage: HERO_DEFAULT_IMAGE,
    heroImageAlt: 'Inteligência Artificial e automação empresarial em Atibaia pela Megaflood',
    servicePriceFrom: 'Planos sob medida',
    turnaround: '7 a 14 dias úteis',
    deliverables: [
      {
        title: 'Atendente de IA 24h no WhatsApp',
        description: 'Responde dúvidas, consulta catálogos, envia orçamentos e agenda atendimentos com linguagem natural.',
      },
      {
        title: 'Qualificação e Registro Automático no CRM',
        description: 'Cada conversa é organizada com histórico, tags e passagem suave para o atendente humano.',
      },
      {
        title: 'Follow-up e Cobranças Inteligentes',
        description: 'Lembretes proativos que reduzem inadimplência e aumentam a taxa de recompra.',
      },
    ],
    faqs: [
      {
        question: 'A IA consegue atender meus clientes no WhatsApp fora do horário comercial?',
        answer:
          'Sim. O agente funciona 24 horas por dia, respondendo dúvidas sobre produtos, prazos e preços e encaminhando pedidos prontos para sua equipe.',
      },
      {
        question: 'Posso assumir a conversa manualmente quando quiser?',
        answer:
          'Sim. Nossa arquitetura de CRM permite pausa imediata da automação e intervenção humana a qualquer momento no mesmo painel.',
      },
    ],
    relatedPaths: [
      '/sistemas-atibaia.html',
      '/criacao-de-sites-atibaia.html',
      '/landing-page-atibaia.html',
      '/cartao-de-visita-atibaia.html',
    ],
  },
];

export const SEO_PAGE_MAP: Record<string, SeoPageConfig> = Object.fromEntries(
  SEO_PAGES.map((p) => [p.path, p])
);

export const GRAFICA_SEO_PAGES = SEO_PAGES.filter((p) => p.group === 'grafica');
export const DIGITAL_SEO_PAGES = SEO_PAGES.filter((p) => p.group === 'digital');

export function normalizeRoutePath(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0];
  if (!clean || clean === '/' || clean === '/index.html') return '/';
  return clean.endsWith('/') ? clean.slice(0, -1) : clean;
}

export function getSeoPageForPath(rawPath: string): SeoPageConfig {
  const normalized = normalizeRoutePath(rawPath);
  return SEO_PAGE_MAP[normalized] || SEO_PAGE_MAP['/'];
}

export function buildStructuredDataGraph(page: SeoPageConfig, baseOrigin: string = SITE_ORIGIN) {
  const canonicalUrl = `${baseOrigin}${page.path === '/' ? '/' : page.path}`;
  const fullImageUrl = `${baseOrigin}${page.heroImage}`;

  const localBusinessNode = {
    '@type': 'LocalBusiness',
    '@id': `${baseOrigin}/#organization`,
    name: 'Megaflood — Gráfica Online e Soluções Digitais em Atibaia',
    url: `${baseOrigin}/`,
    logo: `${baseOrigin}${SITE_LOGO_URL}`,
    image: fullImageUrl,
    description:
      'Gráfica online e estúdio digital em Atibaia-SP especializado em cartões de visita, panfletos, banners, adesivos, windbanners, criação de sites, landing pages, sistemas web e IA para empresas.',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Atibaia',
      addressRegion: 'SP',
      addressCountry: 'BR',
    },
    areaServed: [
      { '@type': 'City', name: 'Atibaia' },
      { '@type': 'City', name: 'Bragança Paulista' },
      { '@type': 'City', name: 'Mairiporã' },
      { '@type': 'City', name: 'Nazaré Paulista' },
      { '@type': 'City', name: 'Bom Jesus dos Perdões' },
    ],
    priceRange: '$$',
  };

  const breadcrumbItems = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Início',
      item: `${baseOrigin}/`,
    },
  ];

  if (page.path !== '/') {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: page.group === 'grafica' ? 'Gráfica em Atibaia' : 'Soluções Digitais em Atibaia',
      item: `${baseOrigin}/#servicos-atibaia`,
    });
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: page.navLabel,
      item: canonicalUrl,
    });
  }

  const graph: Record<string, any>[] = [
    localBusinessNode,
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: page.title,
      description: page.description,
      inLanguage: 'pt-BR',
      isPartOf: { '@id': `${baseOrigin}/#website` },
      about: { '@id': `${baseOrigin}/#organization` },
      dateModified: page.lastmod,
    },
    {
      '@type': 'WebSite',
      '@id': `${baseOrigin}/#website`,
      url: `${baseOrigin}/`,
      name: 'Megaflood',
      inLanguage: 'pt-BR',
      publisher: { '@id': `${baseOrigin}/#organization` },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    },
  ];

  if (page.path !== '/') {
    graph.push({
      '@type': 'Service',
      name: page.h1,
      description: page.description,
      serviceType: page.navLabel,
      provider: { '@id': `${baseOrigin}/#organization` },
      areaServed: { '@type': 'City', name: 'Atibaia' },
      url: canonicalUrl,
    });
  }

  if (page.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: page.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildSitemapXml(baseOrigin: string = SITE_ORIGIN): string {
  const urls = SEO_PAGES.map(
    (p) => `  <url>
    <loc>${baseOrigin}${p.path === '/' ? '/' : p.path}</loc>
    <lastmod>${p.lastmod}</lastmod>
    <priority>${p.priority}</priority>
  </url>`
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}
