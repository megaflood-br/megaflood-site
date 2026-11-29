import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bot,
  Check,
  CheckCheck,
  Package,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Sparkles,
  UserPlus,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  apiFetch,
  formatBRL,
  formatPhoneDisplay,
  formatShortTime,
  ORDER_STATUS_META,
} from '../../lib/api';
import type {
  ClientCRM,
  EvolutionStatus,
  OpenAiAgentStatus,
  OrderRecord,
  WhatsAppConversation,
  WhatsAppMessage,
} from '../../types';

interface AdminCrmChatPanelProps {
  initialPhone?: string | null;
  onGoToReminders?: () => void;
}

const QUICK_REPLIES = [
  {
    cmd: '/confirmar',
    title: 'Confirmar Pedido',
    text: 'Olá! Confirmamos o recebimento do seu pedido na Megaflood. Nossa equipe de arte já iniciou a conferência do arquivo.',
  },
  {
    cmd: '/arte',
    title: 'Solicitar Arte Final',
    text: 'Para agilizar a produção, por favor envie sua arte em PDF/X-1a (CMYK, 300dpi) com sangria de 3mm por aqui mesmo.',
  },
  {
    cmd: '/pix',
    title: 'Enviar Dados Pix',
    text: 'Segue nossa chave Pix CNPJ para liberação imediata da produção: financeiro@megaflood.com.br — envie o comprovante por aqui!',
  },
  {
    cmd: '/pronto',
    title: 'Material Pronto',
    text: 'Boas notícias! Seu material gráfico Megaflood está finalizado e pronto para retirada ou envio.',
  },
  {
    cmd: '/fidelidade',
    title: 'Clube Megaflood',
    text: 'Lembrando que todos os seus pedidos acumulam pontos no Clube Megaflood para trocar por desconto nas próximas impressões!',
  },
];

export function AdminCrmChatPanel({ initialPhone, onGoToReminders }: AdminCrmChatPanelProps) {
  const [conversations, setConversations] = useState<WhatsAppConversation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [clientOrders, setClientOrders] = useState<OrderRecord[]>([]);
  const [filterTab, setFilterTab] = useState<'all' | 'open' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  // Mobile responsive column switcher
  const [mobilePane, setMobilePane] = useState<'list' | 'chat' | 'crm'>('list');

  // Evolution API QR Modal state
  const [evoStatus, setEvoStatus] = useState<EvolutionStatus | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);

  // OpenAI WhatsApp AI Attendant state
  const [aiConfig, setAiConfig] = useState<OpenAiAgentStatus | null>(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiEnabledDraft, setAiEnabledDraft] = useState(true);
  const [aiModelDraft, setAiModelDraft] = useState('gpt-4o-mini');
  const [aiPromptDraft, setAiPromptDraft] = useState('');
  const [savingAiConfig, setSavingAiConfig] = useState(false);
  const [simInput, setSimInput] = useState('');
  const [simLoading, setSimLoading] = useState(false);
  const [aiAlert, setAiAlert] = useState<string | null>(null);

  // Right-column CRM Registration / Edit form (exact pattern from user's screenshot!)
  const [crmName, setCrmName] = useState('');
  const [crmEmail, setCrmEmail] = useState('');
  const [crmCompany, setCrmCompany] = useState('');
  const [crmNeighborhood, setCrmNeighborhood] = useState('');
  const [crmNotes, setCrmNotes] = useState('');
  const [savingClient, setSavingClient] = useState(false);
  const [crmFeedback, setCrmFeedback] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadConversations();
    loadEvolutionStatus();
    loadAiConfig();
  }, []);

  useEffect(() => {
    if (initialPhone && conversations.length > 0) {
      const norm = initialPhone.replace(/\D/g, '');
      const match = conversations.find((c) => c.phone.replace(/\D/g, '').endsWith(norm.slice(-9)));
      if (match) {
        selectConversation(match);
      }
    }
  }, [initialPhone, conversations.length]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  async function loadEvolutionStatus() {
    try {
      const status = await apiFetch<EvolutionStatus>('/api/admin/evolution/status');
      setEvoStatus(status);
    } catch {
      // ignore
    }
  }

  async function loadAiConfig() {
    try {
      const cfg = await apiFetch<OpenAiAgentStatus>('/api/admin/openai/config');
      setAiConfig(cfg);
      setAiEnabledDraft(cfg.enabled);
      setAiModelDraft(cfg.model);
      setAiPromptDraft(cfg.systemPrompt);
    } catch {
      // ignore
    }
  }

  async function handleSaveAiConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingAiConfig(true);
    try {
      const updated = await apiFetch<OpenAiAgentStatus>('/api/admin/openai/config', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: aiEnabledDraft,
          model: aiModelDraft,
          systemPrompt: aiPromptDraft,
        }),
      });
      setAiConfig(updated);
      setAiModalOpen(false);
    } finally {
      setSavingAiConfig(false);
    }
  }

  async function handleSimulateInbound(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || !simInput.trim() || simLoading) return;
    setSimLoading(true);
    setAiAlert(null);
    try {
      const res = await apiFetch<{
        inboundMessage: WhatsAppMessage;
        aiMessage: WhatsAppMessage | null;
        aiMeta: { usedOpenAi: boolean; createdOrderNumber?: string; createdQuoteNumber?: string } | null;
      }>(`/api/admin/crm/conversations/${activeConv.id}/simulate-inbound`, {
        method: 'POST',
        body: JSON.stringify({ body: simInput.trim() }),
      });

      setMessages((prev) => [
        ...prev,
        res.inboundMessage,
        ...(res.aiMessage ? [res.aiMessage] : []),
      ]);
      setSimInput('');
      if (res.aiMeta?.createdOrderNumber) {
        setAiAlert(
          `A IA gerou automaticamente o pedido ${res.aiMeta.createdOrderNumber}! Já disponível para o cliente consultar no site e na aba Pedidos.`
        );
        loadConversations(true);
        if (activeConv.client) {
          apiFetch<{ orders: OrderRecord[] }>(`/api/admin/crm/clients/${activeConv.client.id}/orders`)
            .then((r) => setClientOrders(r.orders))
            .catch(() => {});
        }
      } else if (res.aiMeta?.createdQuoteNumber) {
        setAiAlert(`A IA registrou automaticamente a cotação digital ${res.aiMeta.createdQuoteNumber}!`);
      }
    } catch (err: any) {
      setAiAlert(err.message || 'Erro ao testar IA.');
    } finally {
      setSimLoading(false);
    }
  }

  async function loadConversations(keepSelected = true) {
    try {
      const data = await apiFetch<{ conversations: WhatsAppConversation[] }>(
        '/api/admin/crm/conversations'
      );
      setConversations(data.conversations);
      if (!keepSelected || !selectedId) {
        if (data.conversations.length > 0) {
          selectConversation(data.conversations[0], false);
        }
      }
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  }

  async function selectConversation(conv: WhatsAppConversation, switchMobile = true) {
    setSelectedId(conv.id);
    setCrmFeedback(null);
    if (switchMobile) setMobilePane('chat');

    // Sync right-side CRM form with linked client or blank unregistered form
    if (conv.client) {
      setCrmName(conv.client.name);
      setCrmEmail(conv.client.email || '');
      setCrmCompany(conv.client.company || '');
      setCrmNeighborhood(conv.client.neighborhood || '');
      setCrmNotes(conv.client.notes || '');
      apiFetch<{ orders: OrderRecord[] }>(`/api/admin/crm/clients/${conv.client.id}/orders`)
        .then((res) => setClientOrders(res.orders))
        .catch(() => setClientOrders([]));
    } else {
      setCrmName('');
      setCrmEmail('');
      setCrmCompany('');
      setCrmNeighborhood('');
      setCrmNotes('');
      setClientOrders([]);
    }

    try {
      const res = await apiFetch<{ messages: WhatsAppMessage[] }>(
        `/api/admin/crm/conversations/${conv.id}/messages`
      );
      setMessages(res.messages);
      setConversations((prev) =>
        prev.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
      );
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || !draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message: WhatsAppMessage }>(
        `/api/admin/crm/conversations/${activeConv.id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ body: draft.trim(), messageType: 'text' }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv.id
            ? { ...c, lastMessagePreview: `Você: ${res.message.body}`, lastMessageAt: res.message.createdAt }
            : c
        )
      );
    } catch (error) {
      console.error('Failed to send WhatsApp message:', error);
    } finally {
      setSending(false);
    }
  }

  async function handleSaveCrmClient(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || !crmName.trim()) return;
    setSavingClient(true);
    setCrmFeedback(null);
    try {
      let savedClient: ClientCRM;
      if (activeConv.client) {
        const res = await apiFetch<{ client: ClientCRM }>(
          `/api/admin/crm/clients/${activeConv.client.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              name: crmName,
              email: crmEmail,
              company: crmCompany,
              neighborhood: crmNeighborhood,
              notes: crmNotes,
            }),
          }
        );
        savedClient = res.client;
        setCrmFeedback('Ficha do cliente atualizada.');
      } else {
        const res = await apiFetch<{ client: ClientCRM }>('/api/admin/crm/clients', {
          method: 'POST',
          body: JSON.stringify({
            name: crmName,
            phone: activeConv.phone,
            email: crmEmail,
            company: crmCompany,
            neighborhood: crmNeighborhood,
            notes: crmNotes,
            conversationId: activeConv.id,
          }),
        });
        savedClient = res.client;
        setCrmFeedback('Cliente cadastrado no CRM com +50 pts de fidelidade!');
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv.id
            ? { ...c, clientId: savedClient.id, client: savedClient, displayName: savedClient.name }
            : c
        )
      );
    } catch (err: any) {
      setCrmFeedback(err.message || 'Erro ao salvar cliente.');
    } finally {
      setSavingClient(false);
    }
  }

  async function handleGenerateQr() {
    setQrLoading(true);
    setQrModalOpen(true);
    try {
      const status = await apiFetch<EvolutionStatus>('/api/admin/evolution/qr', {
        method: 'POST',
      });
      setEvoStatus(status);
    } catch (error) {
      console.error('Failed to generate QR:', error);
    } finally {
      setQrLoading(false);
    }
  }

  async function handleToggleSandboxConnection(connected: boolean) {
    setQrLoading(true);
    try {
      const status = await apiFetch<EvolutionStatus>('/api/admin/evolution/sandbox-connect', {
        method: 'POST',
        body: JSON.stringify({ connected }),
      });
      setEvoStatus(status);
      if (connected) {
        setQrModalOpen(false);
      }
    } finally {
      setQrLoading(false);
    }
  }

  const totalUnread = useMemo(
    () => conversations.reduce((acc, c) => acc + c.unreadCount, 0),
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      if (filterTab === 'open' && c.status !== 'open') return false;
      if (filterTab === 'unread' && c.unreadCount === 0) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q) ||
        (c.client?.neighborhood || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, filterTab, search]);

  const showSlashMenu = draft.startsWith('/');
  const matchingQuickReplies = QUICK_REPLIES.filter((qr) =>
    qr.cmd.toLowerCase().includes(draft.trim().toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Header matching the reference CRM top line + Evolution API QR action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 flex-wrap">
          <h1 className="text-2xl font-bold text-[#1E184A] tracking-tight">Atendimento</h1>
          <span className="text-xs text-[#1E184A]/55">
            Conversas do WhatsApp e CRM de pedidos da gráfica.
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              aiConfig?.enabled
                ? 'bg-[#FCE7EF] text-[#B91345] border border-[#B91345]/25 hover:bg-[#F6C5D7]/60'
                : 'bg-white text-[#1E184A]/70 border border-[#1E184A]/15'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>
              IA OpenAI: {aiConfig?.enabled ? 'Ativa' : 'Pausada'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleGenerateQr}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              evoStatus?.connected
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                : 'bg-[#1E184A] text-white hover:bg-[#2A2262]'
            }`}
          >
            {evoStatus?.connected ? (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span>WhatsApp Conectado ({evoStatus.instanceName})</span>
              </>
            ) : (
              <>
                <QrCode className="w-3.5 h-3.5" />
                <span>Conectar Evolution API (QR)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {aiAlert && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{aiAlert}</span>
          </div>
          <button type="button" onClick={() => setAiAlert(null)} className="text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile View Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-white rounded-xl border border-[#1E184A]/10 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('list')}
          className={`py-2 text-xs font-semibold rounded-lg ${
            mobilePane === 'list' ? 'bg-[#1E184A] text-white' : 'text-[#1E184A]/70'
          }`}
        >
          Conversas ({conversations.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('chat')}
          className={`py-2 text-xs font-semibold rounded-lg ${
            mobilePane === 'chat' ? 'bg-[#1E184A] text-white' : 'text-[#1E184A]/70'
          }`}
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('crm')}
          className={`py-2 text-xs font-semibold rounded-lg ${
            mobilePane === 'crm' ? 'bg-[#1E184A] text-white' : 'text-[#1E184A]/70'
          }`}
        >
          CRM Cliente
        </button>
      </div>

      {/* 3-Column CRM & WhatsApp Interface matching the user's attached screenshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-215px)] min-h-[560px]">
        {/* LEFT COLUMN: Filter tabs, Search, Conversation List */}
        <div
          className={`lg:col-span-3 flex flex-col gap-3 min-h-0 ${
            mobilePane === 'list' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Segmented filter tabs matching screenshot */}
          <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-[#1E184A]/10">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                filterTab === 'all'
                  ? 'bg-[#1E184A] text-white'
                  : 'text-[#1E184A]/70 hover:text-[#1E184A]'
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('open')}
              className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                filterTab === 'open'
                  ? 'bg-[#1E184A] text-white'
                  : 'text-[#1E184A]/70 hover:text-[#1E184A]'
              }`}
            >
              Abertas
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('unread')}
              className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                filterTab === 'unread'
                  ? 'bg-[#1E184A] text-white'
                  : 'text-[#1E184A]/70 hover:text-[#1E184A]'
              }`}
            >
              <span>Não lidas</span>
              {totalUnread > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#B91345] text-white font-mono tabular-nums">
                  {totalUnread}
                </span>
              )}
            </button>
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente, bairro ou mensagem..."
              className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-white rounded-xl border border-[#1E184A]/12 focus:outline-none focus:border-[#B91345]"
            />
          </div>

          {/* Conversation cards list */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredConversations.map((conv) => {
              const isSelected = conv.id === selectedId;
              const initials = conv.client
                ? conv.client.name
                    .split(' ')
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()
                : '+5';
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv)}
                  className={`w-full text-left p-3.5 rounded-2xl bg-white transition-all flex items-center gap-3 ${
                    isSelected
                      ? 'border-2 border-[#1E184A] bg-[#F8F6FC] shadow-xs'
                      : 'border border-[#1E184A]/10 hover:border-[#B91345]/40'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${
                      isSelected
                        ? 'bg-[#1E184A] text-white'
                        : 'bg-[#1E184A]/8 text-[#1E184A]'
                    }`}
                  >
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1E184A] truncate">
                        {conv.displayName}
                      </span>
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 ${
                          conv.unreadCount > 0 ? 'text-[#B91345] font-bold' : 'text-[#1E184A]/45'
                        }`}
                      >
                        {formatShortTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className="text-[11px] text-[#1E184A]/60 truncate">
                        {conv.lastMessagePreview}
                      </p>
                      {conv.unreadCount > 0 && (
                        <span className="w-5 h-5 rounded-full bg-[#B91345] text-white text-[10px] font-bold font-mono flex items-center justify-center shrink-0">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* CENTER COLUMN: Chat thread with Deep Indigo Header + Composer */}
        <div
          className={`lg:col-span-6 bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden flex-col min-h-0 ${
            mobilePane === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {activeConv ? (
            <>
              {/* Deep Midnight Indigo Header matching screenshot */}
              <div className="px-5 py-3.5 bg-[#1E184A] text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-xs font-bold shrink-0">
                    {activeConv.client
                      ? activeConv.client.name
                          .split(' ')
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')
                          .toUpperCase()
                      : '+5'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{activeConv.displayName}</p>
                    <p className="text-[11px] text-white/65 font-mono truncate">
                      {formatPhoneDisplay(activeConv.phone)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobilePane('crm')}
                  className="lg:hidden px-3 py-1.5 rounded-lg bg-white/15 text-xs font-semibold whitespace-nowrap"
                >
                  Ver CRM
                </button>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#FAF9FC]">
                {messages.map((msg) => {
                  const isOutbound = msg.direction === 'outbound';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                          isOutbound
                            ? 'bg-[#B91345] text-white rounded-br-sm'
                            : 'bg-white border border-[#1E184A]/10 text-[#1E184A] rounded-bl-sm'
                        }`}
                      >
                        {msg.messageType !== 'text' && (
                          <p
                            className={`text-[10px] font-semibold mb-1 ${
                              isOutbound ? 'text-[#FCE7EF]' : 'text-[#B91345]'
                            }`}
                          >
                            {msg.messageType === 'order_update'
                              ? 'Atualização Automática de Pedido'
                              : msg.messageType === 'payment_reminder'
                                ? 'Lembrete Automático de Pagamento'
                                : msg.messageType === 'ai_reply'
                                  ? 'Atendente IA Megaflood (OpenAI)'
                                  : msg.messageType === 'otp'
                                    ? 'Código de Acesso WhatsApp'
                                    : 'Clube Megaflood'}
                          </p>
                        )}
                        <p className="leading-relaxed whitespace-pre-wrap">{msg.body}</p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] font-mono tabular-nums ${
                            isOutbound ? 'text-white/75' : 'text-[#1E184A]/45'
                          }`}
                        >
                          <span>{formatShortTime(msg.createdAt)}</span>
                          {isOutbound && <CheckCheck className="w-3 h-3" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Simulate Customer Inbound Message to Test OpenAI Attendant Live */}
              <form
                onSubmit={handleSimulateInbound}
                className="px-3.5 py-2 bg-[#FCE7EF]/45 border-t border-[#B91345]/15 flex items-center gap-2"
              >
                <Bot className="w-4 h-4 text-[#B91345] shrink-0" />
                <input
                  type="text"
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  placeholder='Testar IA como cliente (ex: "Quero pedir cartão de visita para retirada")'
                  className="flex-1 bg-white px-3 py-1.5 text-xs rounded-lg border border-[#B91345]/20 focus:outline-none focus:border-[#B91345]"
                />
                <button
                  type="submit"
                  disabled={simLoading || !simInput.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#1E184A] hover:bg-[#B91345] text-white text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {simLoading ? 'IA respondendo...' : 'Testar IA'}
                </button>
              </form>

              {/* Quick replies slash command popup + Message Composer */}
              <div className="p-3.5 bg-white border-t border-[#1E184A]/10 relative">
                {showSlashMenu && matchingQuickReplies.length > 0 && (
                  <div className="absolute bottom-full left-3.5 right-3.5 mb-2 bg-white rounded-xl border border-[#1E184A]/15 shadow-xl overflow-hidden z-20">
                    <div className="px-3 py-2 bg-[#F8F7FA] border-b border-[#1E184A]/8 text-[11px] font-semibold text-[#1E184A]/60">
                      Mensagens prontas (clique para inserir)
                    </div>
                    {matchingQuickReplies.map((qr) => (
                      <button
                        key={qr.cmd}
                        type="button"
                        onClick={() => setDraft(qr.text)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#FCE7EF]/50 transition-colors border-b last:border-b-0 border-[#1E184A]/6"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#B91345]">{qr.cmd}</span>
                          <span className="text-xs font-semibold text-[#1E184A]">{qr.title}</span>
                        </div>
                        <p className="text-[11px] text-[#1E184A]/60 truncate mt-0.5">{qr.text}</p>
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Escreva uma mensagem, ou / para as mensagens prontas"
                    className="flex-1 px-4 py-2.5 text-sm bg-[#F8F7FA] rounded-full border border-[#1E184A]/12 focus:outline-none focus:border-[#B91345]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="w-10 h-10 rounded-full bg-[#B91345] hover:bg-[#9E0F3A] text-white flex items-center justify-center transition-colors disabled:opacity-50 shrink-0"
                    aria-label="Enviar mensagem"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-[#1E184A]/50">
              Selecione uma conversa à esquerda para iniciar o atendimento.
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Deep Midnight Indigo CRM Panel (faithful to user's screenshot!) */}
        <div
          className={`lg:col-span-3 bg-[#1E184A] text-white rounded-2xl p-5 flex-col overflow-y-auto min-h-0 ${
            mobilePane === 'crm' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {activeConv ? (
            <>
              <div className="text-center pb-4 border-b border-white/10">
                <div className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-2.5">
                  {activeConv.client ? (
                    <Award className="w-5 h-5 text-[#F6C5D7]" />
                  ) : (
                    <UserPlus className="w-5 h-5 text-[#F6C5D7]" />
                  )}
                </div>
                <h2 className="text-base font-bold">
                  {activeConv.client ? activeConv.client.name : 'Cliente não cadastrado'}
                </h2>
                <p className="text-xs text-white/65 mt-1 leading-relaxed">
                  {activeConv.client
                    ? `${activeConv.client.loyaltyTier} · ${activeConv.client.loyaltyPoints} pts Clube Megaflood`
                    : 'Salve o contato para acompanhar histórico de pedidos, recorrências e pontos de fidelidade.'}
                </p>
                <div className="mt-2.5 inline-block px-3 py-1 rounded-lg bg-white/10 font-mono text-xs text-white/90">
                  {formatPhoneDisplay(activeConv.phone)}
                </div>
              </div>

              {/* Quick client stats when registered */}
              {activeConv.client && (
                <div className="grid grid-cols-2 gap-2.5 my-4">
                  <div className="p-3 rounded-xl bg-white/8 border border-white/10">
                    <p className="text-[11px] text-white/60">Pedidos</p>
                    <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                      {activeConv.client.totalOrders}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/8 border border-white/10">
                    <p className="text-[11px] text-white/60">Total Comprado</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-[#F6C5D7] mt-0.5">
                      {formatBRL(activeConv.client.totalSpent)}
                    </p>
                  </div>
                </div>
              )}

              {/* CRM Form (matches dark input fields + blush action button from screenshot) */}
              <form onSubmit={handleSaveCrmClient} className="space-y-3 mt-3">
                <div>
                  <label className="block text-[11px] font-semibold text-white/75 mb-1">Nome</label>
                  <input
                    type="text"
                    required
                    value={crmName}
                    onChange={(e) => setCrmName(e.target.value)}
                    placeholder="Nome do cliente"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white/10 border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:border-[#F6C5D7]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-white/75 mb-1">
                    E-mail (opcional)
                  </label>
                  <input
                    type="email"
                    value={crmEmail}
                    onChange={(e) => setCrmEmail(e.target.value)}
                    placeholder="cliente@empresa.com.br"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white/10 border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:border-[#F6C5D7]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-white/75 mb-1">
                      Empresa
                    </label>
                    <input
                      type="text"
                      value={crmCompany}
                      onChange={(e) => setCrmCompany(e.target.value)}
                      placeholder="Empresa"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white/10 border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:border-[#F6C5D7]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-white/75 mb-1">
                      Bairro
                    </label>
                    <input
                      type="text"
                      value={crmNeighborhood}
                      onChange={(e) => setCrmNeighborhood(e.target.value)}
                      placeholder="Bairro"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white/10 border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:border-[#F6C5D7]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-white/75 mb-1">
                    Anotações
                  </label>
                  <textarea
                    rows={3}
                    value={crmNotes}
                    onChange={(e) => setCrmNotes(e.target.value)}
                    placeholder="Preferências de papel, acabamentos ou observações..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white/10 border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:border-[#F6C5D7]"
                  />
                </div>

                {crmFeedback && (
                  <p className="text-[11px] text-[#F6C5D7] font-medium">{crmFeedback}</p>
                )}

                <button
                  type="submit"
                  disabled={savingClient}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#F6C5D7] hover:bg-[#FCE7EF] text-[#1E184A] text-xs font-bold transition-colors disabled:opacity-60"
                >
                  {savingClient
                    ? 'Salvando...'
                    : activeConv.client
                      ? 'Atualizar ficha CRM'
                      : 'Salvar cliente'}
                </button>
              </form>

              {/* Recent Orders for Registered Client */}
              {activeConv.client && (
                <div className="mt-5 pt-4 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white/90 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-[#F6C5D7]" />
                      Pedidos Recentes
                    </span>
                    {onGoToReminders && (
                      <button
                        type="button"
                        onClick={onGoToReminders}
                        className="text-[11px] text-[#F6C5D7] hover:underline"
                      >
                        + Cobrança
                      </button>
                    )}
                  </div>
                  {clientOrders.length === 0 ? (
                    <p className="text-[11px] text-white/50">Nenhum pedido vinculado ainda.</p>
                  ) : (
                    clientOrders.slice(0, 3).map((ord) => (
                      <div
                        key={ord.id}
                        className="p-2.5 rounded-xl bg-white/8 border border-white/10 text-[11px]"
                      >
                        <div className="flex justify-between font-mono">
                          <span className="font-bold text-[#F6C5D7]">{ord.orderNumber}</span>
                          <span>{formatBRL(ord.totalPrice)}</span>
                        </div>
                        <p className="text-white/85 truncate mt-0.5">{ord.productName}</p>
                        <p className="text-white/55 mt-0.5">
                          Status: {ORDER_STATUS_META[ord.status]?.label}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-white/60 text-center">
              Selecione uma conversa para visualizar ou cadastrar o cliente no CRM.
            </div>
          )}
        </div>
      </div>

      {/* Evolution API QR Code Connection Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#151036]/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#1E184A] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-[#F6C5D7]" />
                <div>
                  <h3 className="text-sm font-bold">Conexão Evolution API (WhatsApp)</h3>
                  <p className="text-[11px] text-white/65">
                    Instância: {evoStatus?.instanceName || 'megaflood-principal'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 text-center space-y-4">
              {evoStatus?.connected ? (
                <div className="py-4 space-y-3">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <Check className="w-7 h-7" />
                  </div>
                  <p className="text-base font-bold text-[#1E184A]">WhatsApp Conectado</p>
                  <p className="text-xs text-[#1E184A]/65">
                    {evoStatus.phoneConnected} · Envios automáticos de status e lembretes ativos.
                  </p>
                  {evoStatus.mode === 'sandbox' && (
                    <button
                      type="button"
                      onClick={() => handleToggleSandboxConnection(false)}
                      className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 inline-flex items-center gap-1.5"
                    >
                      <WifiOff className="w-3.5 h-3.5" />
                      Desconectar sessão de teste
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <p className="text-xs text-[#1E184A]/70 leading-relaxed">
                    Abra o WhatsApp no celular da gráfica, acesse{' '}
                    <strong>Dispositivos conectados → Conectar dispositivo</strong> e aponte a câmera para o QR Code abaixo.
                  </p>

                  <div className="w-60 h-60 mx-auto rounded-2xl border-2 border-[#1E184A]/15 bg-[#F8F7FA] flex items-center justify-center overflow-hidden p-3">
                    {qrLoading ? (
                      <RefreshCw className="w-8 h-8 text-[#B91345] animate-spin" />
                    ) : evoStatus?.qrCodeDataUrl ? (
                      <img
                        src={evoStatus.qrCodeDataUrl}
                        alt="QR Code Evolution API"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-[#1E184A]/50">Gerando QR Code...</span>
                    )}
                  </div>

                  {!evoStatus?.apiConfigured && (
                    <div className="p-3.5 rounded-xl bg-[#FCE7EF]/60 border border-[#B91345]/20 text-left text-[11px] text-[#1E184A] space-y-2">
                      <p>
                        <strong>Modo Demonstração Evolution API:</strong> Para conectar seu servidor Evolution real, defina{' '}
                        <code className="font-mono">EVOLUTION_API_URL</code> e{' '}
                        <code className="font-mono">EVOLUTION_API_KEY</code> nas variáveis de ambiente do servidor.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleToggleSandboxConnection(true)}
                        className="w-full py-2 rounded-lg bg-[#B91345] hover:bg-[#9E0F3A] text-white font-semibold transition-colors"
                      >
                        Simular leitura do QR e conectar agora
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGenerateQr}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E184A]/70 hover:text-[#B91345]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Gerar novo QR Code
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {/* OpenAI WhatsApp AI Attendant Configuration Modal */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#151036]/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#1E184A] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Bot className="w-5 h-5 text-[#F6C5D7]" />
                <div>
                  <h3 className="text-sm font-bold">Atendente IA WhatsApp (OpenAI)</h3>
                  <p className="text-[11px] text-white/65">
                    Responde dúvidas, consulta catálogo/frete e gera pedidos reais no site.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAiConfig} className="p-6 space-y-4">
              <div
                className={`p-3.5 rounded-xl border text-xs ${
                  aiConfig?.apiConfigured
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {aiConfig?.apiConfigured ? (
                  <p>
                    <strong>OpenAI conectado:</strong> a variável <code className="font-mono">OPENAI_API_KEY</code> está ativa no servidor.
                  </p>
                ) : (
                  <p>
                    <strong>Modo Assistido Local ativo:</strong> para ativar respostas avançadas da OpenAI, adicione{' '}
                    <code className="font-mono">OPENAI_API_KEY</code> nas variáveis de ambiente do servidor. Mesmo sem a chave, o simulador local já tira pedidos e responde prazos/frete.
                  </p>
                )}
              </div>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#1E184A]">Atendimento Automático por IA</p>
                  <p className="text-[11px] text-[#1E184A]/60">
                    Responder automaticamente novas mensagens no webhook da Evolution API
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={aiEnabledDraft}
                  onChange={(e) => setAiEnabledDraft(e.target.checked)}
                  className="w-4 h-4 accent-[#B91345]"
                />
              </label>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                  Modelo OpenAI
                </label>
                <select
                  value={aiModelDraft}
                  onChange={(e) => setAiModelDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-[#1E184A]/15 bg-white"
                >
                  <option value="gpt-4o-mini">gpt-4o-mini (Rápido e econômico)</option>
                  <option value="gpt-4o">gpt-4o (Máxima precisão)</option>
                  <option value="gpt-4.1-mini">gpt-4.1-mini</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                  Instruções de Atendimento (Prompt)
                </label>
                <textarea
                  rows={5}
                  value={aiPromptDraft}
                  onChange={(e) => setAiPromptDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 text-[11px] text-[#1E184A]/70">
                Webhook Evolution API para apontar no seu servidor:{' '}
                <code className="font-mono font-bold text-[#1E184A]">POST /api/webhooks/evolution</code>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#1E184A]/15 text-xs font-semibold text-[#1E184A]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAiConfig}
                  className="px-4 py-2 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold"
                >
                  {savingAiConfig ? 'Salvando...' : 'Salvar Configuração IA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
