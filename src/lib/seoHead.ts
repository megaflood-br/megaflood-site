import {
  buildStructuredDataGraph,
  SITE_NAME,
  SITE_ORIGIN,
  type SeoPageConfig,
} from '../data/seoPages';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyClientSeoHead(page: SeoPageConfig): void {
  const origin =
    typeof window !== 'undefined' && window.location.hostname === 'megaflood.com.br'
      ? SITE_ORIGIN
      : SITE_ORIGIN;
  const canonicalUrl = `${origin}${page.path === '/' ? '/' : page.path}`;
  const fullImage = `${origin}${page.heroImage}`;

  document.title = page.title;
  upsertCanonical(canonicalUrl);
  upsertMeta('name', 'description', page.description);
  upsertMeta('name', 'keywords', page.keywords);

  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:locale', 'pt_BR');
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:title', page.title);
  upsertMeta('property', 'og:description', page.description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', fullImage);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', page.title);
  upsertMeta('name', 'twitter:description', page.description);
  upsertMeta('name', 'twitter:image', fullImage);

  const schemaGraph = buildStructuredDataGraph(page, origin);
  let script = document.getElementById('megaflood-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'megaflood-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schemaGraph);
}
