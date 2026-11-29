import React from 'react';
import { MapPin } from 'lucide-react';
import { DIGITAL_SEO_PAGES, GRAFICA_SEO_PAGES } from '../data/seoPages';

interface SeoFooterProps {
  onNavigate: (path: string) => void;
}

export function SeoFooter({ onNavigate }: SeoFooterProps) {
  function handleLinkClick(e: React.MouseEvent<HTMLAnchorElement>, path: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(path);
  }

  return (
    <footer className="bg-[#151036] text-white/75 mt-auto border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
          {/* Brand & Local SEO Atibaia */}
          <div className="md:col-span-4 space-y-3">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="inline-flex items-center bg-white rounded-xl px-3 py-1.5"
            >
              <img
                src="/assets/aistudio/mega_9f4bc9ae.png"
                alt="Megaflood Atibaia"
                className="h-7 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </a>
            <p className="text-xs text-white/70 leading-relaxed max-w-xs">
              Gráfica online e estúdio de tecnologia em Atibaia-SP. Impressos profissionais com
              rastreio via WhatsApp, clube de fidelidade, sites otimizados para o Google, sistemas e IA.
            </p>
            <p className="text-xs text-[#F6C5D7] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>Atibaia e Região Bragantina · SP</span>
            </p>
          </div>

          {/* 8 Preserved Gráfica SEO Pages */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold text-white tracking-wide mb-3">
              Gráfica em Atibaia
            </h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {GRAFICA_SEO_PAGES.map((page) => (
                <li key={page.path}>
                  <a
                    href={page.path}
                    onClick={(e) => handleLinkClick(e, page.path)}
                    className="hover:text-white transition-colors"
                  >
                    {page.navLabel}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* 4 Preserved Digital & IA SEO Pages */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold text-white tracking-wide mb-3">
              Sites, Sistemas e IA em Atibaia
            </h3>
            <ul className="space-y-2 text-xs">
              {DIGITAL_SEO_PAGES.map((page) => (
                <li key={page.path}>
                  <a
                    href={page.path}
                    onClick={(e) => handleLinkClick(e, page.path)}
                    className="hover:text-white transition-colors"
                  >
                    {page.navLabel} em Atibaia
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/55">
          <p>© {new Date().getFullYear()} Megaflood · Atibaia, SP. Todos os direitos reservados.</p>
          <div className="flex items-center gap-5">
            <a href="/sitemap.xml" className="hover:text-white transition-colors">
              Sitemap XML
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
