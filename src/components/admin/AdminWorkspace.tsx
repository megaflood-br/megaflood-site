import React, { useState } from 'react';
import {
  Award,
  BellRing,
  FileSpreadsheet,
  FileText,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Store,
  X,
} from 'lucide-react';
import type { AuthUser } from '../../types';
import { AdminCrmChatPanel } from './AdminCrmChatPanel';
import { AdminCsvPricingPanel } from './AdminCsvPricingPanel';
import { AdminLogisticsPanel } from './AdminLogisticsPanel';
import { AdminLoyaltyPanel } from './AdminLoyaltyPanel';
import { AdminOrdersPanel } from './AdminOrdersPanel';
import { AdminQuotesPanel } from './AdminQuotesPanel';
import { AdminRemindersPanel } from './AdminRemindersPanel';

type AdminTab = 'orders' | 'crm' | 'quotes' | 'logistics' | 'pricing' | 'reminders' | 'loyalty';

interface AdminWorkspaceProps {
  user: AuthUser;
  onBackToStore: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'orders', label: 'Pedidos em Tempo Real', icon: Package },
  { id: 'crm', label: 'Atendimento, CRM & IA', icon: MessageSquare },
  { id: 'quotes', label: 'Cotações Sites & IA', icon: FileText },
  { id: 'logistics', label: 'Frete & Pontos Retirada', icon: MapPin },
  { id: 'pricing', label: 'CSV Futura & Margens', icon: FileSpreadsheet },
  { id: 'reminders', label: 'Cobranças WhatsApp', icon: BellRing },
  { id: 'loyalty', label: 'Clube Fidelidade', icon: Award },
];

export function AdminWorkspace({ user, onBackToStore, onLogout }: AdminWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [chatTargetPhone, setChatTargetPhone] = useState<string | null>(null);

  function handleOpenChatForPhone(phone: string) {
    setChatTargetPhone(phone);
    setActiveTab('crm');
  }

  return (
    <div className="min-h-screen bg-[#F8F7FA] flex">
      {/* Desktop Sidebar (Deep Midnight Indigo #1E184A matching brand logo) */}
      <aside className="hidden lg:flex w-64 bg-[#1E184A] text-white flex-col shrink-0 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="bg-white rounded-xl px-3 py-1.5 inline-flex items-center">
            <img
              src="/assets/aistudio/mega_9f4bc9ae.png"
              alt="Megaflood"
              className="h-7 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#B91345] text-white'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="px-3 py-2">
            <p className="text-xs font-bold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-white/55 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#F6C5D7] hover:bg-white/10 transition-colors"
          >
            <Store className="w-4 h-4" />
            Ver Loja Pública
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#1E184A] text-white px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="p-1.5 rounded-lg hover:bg-white/10"
              aria-label="Abrir navegação"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm tracking-tight">megaflood · Gestão</span>
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="px-3 py-1.5 rounded-lg bg-[#B91345] text-xs font-semibold whitespace-nowrap"
          >
            Ver Loja
          </button>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-64 bg-[#1E184A] text-white flex flex-col h-full shadow-2xl">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <div className="bg-white rounded-lg px-2.5 py-1">
                  <img
                    src="/assets/aistudio/mega_9f4bc9ae.png"
                    alt="Megaflood"
                    className="h-6 w-auto"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <button type="button" onClick={() => setMobileNavOpen(false)}>
                  <X className="w-5 h-5 text-white/70" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                        active ? 'bg-[#B91345] text-white' : 'text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="p-3 border-t border-white/10 space-y-1">
                <button
                  type="button"
                  onClick={onBackToStore}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#F6C5D7]"
                >
                  <Store className="w-4 h-4" />
                  Ver Loja Pública
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white/70"
                >
                  <LogOut className="w-4 h-4" />
                  Sair
                </button>
              </div>
            </div>
            <div
              className="flex-1 bg-black/45"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {activeTab === 'orders' && (
            <AdminOrdersPanel onOpenChatForPhone={handleOpenChatForPhone} />
          )}
          {activeTab === 'crm' && (
            <AdminCrmChatPanel
              initialPhone={chatTargetPhone}
              onGoToReminders={() => setActiveTab('reminders')}
            />
          )}
          {activeTab === 'quotes' && (
            <AdminQuotesPanel onOpenChatForPhone={handleOpenChatForPhone} />
          )}
          {activeTab === 'logistics' && <AdminLogisticsPanel />}
          {activeTab === 'pricing' && <AdminCsvPricingPanel />}
          {activeTab === 'reminders' && <AdminRemindersPanel />}
          {activeTab === 'loyalty' && <AdminLoyaltyPanel />}
        </main>
      </div>
    </div>
  );
}
