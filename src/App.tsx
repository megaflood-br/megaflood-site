import React, { useEffect, useState } from 'react';
import { CustomerAuthModal } from './components/AuthModal';
import { SeoLandingPage } from './components/SeoLandingPage';
import { StorefrontView } from './components/StorefrontView';
import { AdminWorkspace } from './components/admin/AdminWorkspace';
import { getSeoPageForPath, normalizeRoutePath, SEO_PAGE_MAP } from './data/seoPages';
import { apiFetch, setAuthToken } from './lib/api';
import { applyClientSeoHead } from './lib/seoHead';
import type { AuthStateResponse, AuthUser } from './types';

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizeRoutePath(typeof window !== 'undefined' ? window.location.pathname : '/')
  );
  const [view, setView] = useState<'storefront' | 'admin'>('storefront');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');

  useEffect(() => {
    refreshAuthState();
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = normalizeRoutePath(window.location.pathname);
      setCurrentPath(next);
      setView('storefront');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (view === 'admin') {
      document.title = 'Painel Administrativo | Megaflood';
      return;
    }
    const page = getSeoPageForPath(currentPath);
    applyClientSeoHead(page);
  }, [currentPath, view]);

  function navigateTo(targetPath: string) {
    const normalized = normalizeRoutePath(targetPath);
    if (typeof window !== 'undefined' && window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
    setView('storefront');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function refreshAuthState() {
    try {
      const state = await apiFetch<AuthStateResponse>('/api/auth/state');
      setUser(state.user);
    } catch (error) {
      console.error('Failed to fetch auth state:', error);
    }
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setView('storefront');
  }

  if (view === 'admin' && user?.role === 'admin') {
    return (
      <AdminWorkspace
        user={user}
        onBackToStore={() => setView('storefront')}
        onLogout={handleLogout}
      />
    );
  }

  const activeSeoPage = currentPath !== '/' ? SEO_PAGE_MAP[currentPath] : null;

  return (
    <>
      {activeSeoPage ? (
        <SeoLandingPage
          page={activeSeoPage}
          user={user}
          onNavigate={navigateTo}
          onOpenAuth={(tab = 'login') => {
            setAuthModalTab(tab);
            setAuthModalOpen(true);
          }}
          onOpenAdmin={() => {
            if (user?.role === 'admin') setView('admin');
          }}
          onRefreshAuth={refreshAuthState}
        />
      ) : (
        <StorefrontView
          user={user}
          onNavigate={navigateTo}
          onOpenAuth={(tab = 'login') => {
            setAuthModalTab(tab);
            setAuthModalOpen(true);
          }}
          onOpenAdmin={() => {
            if (user?.role === 'admin') setView('admin');
          }}
          onLogout={handleLogout}
          onRefreshAuth={refreshAuthState}
        />
      )}

      <CustomerAuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(loggedUser) => {
          setUser(loggedUser);
          if (loggedUser.role === 'admin') {
            setView('admin');
          }
        }}
      />
    </>
  );
}
