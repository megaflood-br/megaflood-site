import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, MessageSquare, RefreshCw, Send, X } from 'lucide-react';
import { apiFetch, formatBRL, formatDateBR, formatPhoneDisplay } from '../../lib/api';
import type { DigitalQuote } from '../../types';

interface AdminQuotesPanelProps {
  onOpenChatForPhone: (phone: string) => void;
}

const QUOTE_STATUS_LABELS: Record<DigitalQuote['status'], { label: string; color: string }> = {
  nova: { label: 'Nova Cotação', color: 'text-[#B91345]' },
  em_analise: { label: 'Em Análise', color: 'text-amber-700' },
  orcada: { label: 'Orçada / Enviada', color: 'text-indigo-700' },
  aprovada: { label: 'Aprovada', color: 'text-emerald-700' },
  recusada: { label: 'Recusada', color: 'text-slate-500' },
};

export function AdminQuotesPanel({ onOpenChatForPhone }: AdminQuotesPanelProps) {
  const [quotes, setQuotes] = useState<DigitalQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedQuote, setSelectedQuote] = useState<DigitalQuote | null>(null);
  const [quotedPrice, setQuotedPrice] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [status, setStatus] = useState<DigitalQuote['status']>('orcada');
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadQuotes();
  }, []);

  async function loadQuotes() {
    setLoading(true);
    try {
      const data = await apiFetch<{ quotes: DigitalQuote[] }>('/api/admin/quotes');
      setQuotes(data.quotes);
    } catch (error) {
      console.error('Failed to load digital quotes:', error);
    } finally {
      setLoading(false);
    }
  }

  function openQuote(q: DigitalQuote) {
    setSelectedQuote(q);
    setQuotedPrice(q.quotedPrice !== null ? String(q.quotedPrice) : '');
    setAdminNotes(q.adminNotes || '');
    setStatus(q.status === 'nova' ? 'orcada' : q.status);
    setSendWhatsApp(true);
  }

  async function handleSaveQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedQuote) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ quote: DigitalQuote; whatsappSent: boolean }>(
        `/api/admin/quotes/${selectedQuote.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            quotedPrice: quotedPrice.trim() ? Number(quotedPrice) : null,
            adminNotes,
            sendWhatsApp,
          }),
        }
      );
      setQuotes((prev) => prev.map((q) => (q.id === res.quote.id ? res.quote : q)));
      setSelectedQuote(res.quote);
      setToast(
        res.whatsappSent
          ? `Cotação ${res.quote.quoteNumber} salva e proposta enviada no WhatsApp do cliente!`
          : `Cotação ${res.quote.quoteNumber} atualizada.`
      );
      setTimeout(() => setToast(null), 4500);
    } catch (err: any) {
      setToast(err.message || 'Erro ao salvar cotação.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E184A] tracking-tight">
            Cotações de Sites, Landing Pages, Sistemas e IA
          </h1>
          <p className="text-sm text-[#1E184A]/60 mt-0.5">
            Analise os briefings enviados pelo formulário de cotação do site ou via WhatsApp IA e envie o valor fechado diretamente no WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={loadQuotes}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#1E184A]/12 text-xs font-semibold text-[#1E184A] hover:bg-[#F8F7FA] self-start sm:self-auto whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar
        </button>
      </div>

      {toast && (
        <div className="px-4 py-3 rounded-xl bg-[#1E184A] text-white text-xs font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#F6C5D7] shrink-0" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="text-white/70 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E184A]/10 text-[11px] font-semibold text-[#1E184A]/55 bg-[#F8F7FA]/60">
                <th className="py-3 px-4">Protocolo</th>
                <th className="py-3 px-4">Cliente / Empresa</th>
                <th className="py-3 px-4">Serviço</th>
                <th className="py-3 px-4">Faixa & Prazo</th>
                <th className="py-3 px-4 text-right">Valor Cotado</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E184A]/8 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#1E184A]/55">
                    Carregando cotações...
                  </td>
                </tr>
              ) : quotes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#1E184A]/55">
                    Nenhuma solicitação de cotação recebida ainda.
                  </td>
                </tr>
              ) : (
                quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-[#F8F7FA]/75 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openQuote(q)}
                        className="font-mono text-xs font-bold text-[#1E184A] hover:text-[#B91345]"
                      >
                        {q.quoteNumber}
                      </button>
                      <p className="text-[11px] text-[#1E184A]/50 tabular-nums">{formatDateBR(q.createdAt)}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-semibold text-[#1E184A]">{q.name}</p>
                      <p className="text-[11px] text-[#1E184A]/55">
                        {q.company ? `${q.company} · ` : ''}
                        <span className="font-mono">{formatPhoneDisplay(q.phone)}</span>
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[240px]">
                      <p className="text-xs font-semibold text-[#1E184A] truncate">{q.serviceType}</p>
                      <p className="text-[11px] text-[#1E184A]/55 truncate">{q.projectDetails}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="text-xs font-medium text-[#1E184A]">{q.budgetRange}</p>
                      <p className="text-[11px] text-[#1E184A]/55">{q.desiredDeadline}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono text-xs font-bold tabular-nums">
                      {q.quotedPrice !== null ? (
                        <span className="text-[#B91345]">{formatBRL(q.quotedPrice)}</span>
                      ) : (
                        <span className="text-[#1E184A]/45 font-sans font-normal">A orçar</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`text-xs font-semibold ${QUOTE_STATUS_LABELS[q.status]?.color || ''}`}>
                        {QUOTE_STATUS_LABELS[q.status]?.label || q.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenChatForPhone(q.phone)}
                          className="p-2 rounded-lg text-[#1E184A]/70 hover:text-[#B91345] hover:bg-[#FCE7EF]/60"
                          title="Abrir conversa no WhatsApp"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openQuote(q)}
                          className="px-3 py-1.5 rounded-lg bg-[#1E184A] hover:bg-[#B91345] text-white text-xs font-semibold transition-colors"
                        >
                          Orçar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quote Inspector Drawer */}
      {selectedQuote && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#151036]/55 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="px-6 py-5 bg-[#1E184A] text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-mono text-[#F6C5D7]">{selectedQuote.quoteNumber}</p>
                <h3 className="text-lg font-bold">{selectedQuote.name}</h3>
                <p className="text-xs text-white/70">
                  {selectedQuote.serviceType} · {formatPhoneDisplay(selectedQuote.phone)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedQuote(null)}
                className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuote} className="p-6 space-y-5 flex-1">
              <div className="p-4 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#1E184A]">
                  <FileText className="w-4 h-4 text-[#B91345]" />
                  <span>Briefing do Cliente</span>
                </div>
                <p className="text-[#1E184A]/80 leading-relaxed whitespace-pre-wrap">
                  {selectedQuote.projectDetails || 'Sem descrição detalhada.'}
                </p>
                <div className="pt-2 border-t border-[#1E184A]/10 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-[#1E184A]/55">Empresa:</span>{' '}
                    <strong>{selectedQuote.company || 'Não informada'}</strong>
                  </div>
                  <div>
                    <span className="text-[#1E184A]/55">Faixa prevista:</span>{' '}
                    <strong>{selectedQuote.budgetRange}</strong>
                  </div>
                  <div>
                    <span className="text-[#1E184A]/55">Prazo:</span>{' '}
                    <strong>{selectedQuote.desiredDeadline}</strong>
                  </div>
                  <div>
                    <span className="text-[#1E184A]/55">Domínio próprio:</span>{' '}
                    <strong>{selectedQuote.hasDomain ? 'Sim' : 'Não / A contratar'}</strong>
                  </div>
                </div>
                {selectedQuote.features.length > 0 && (
                  <div className="pt-2 border-t border-[#1E184A]/10">
                    <p className="text-[11px] font-semibold text-[#1E184A]/60 mb-1">Recursos marcados:</p>
                    <p className="text-xs font-medium text-[#1E184A]">
                      {selectedQuote.features.join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                    Valor da Cotação (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={quotedPrice}
                    onChange={(e) => setQuotedPrice(e.target.value)}
                    placeholder="Ex: 2490.00"
                    className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DigitalQuote['status'])}
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 bg-white focus:outline-none focus:border-[#B91345]"
                  >
                    <option value="nova">Nova</option>
                    <option value="em_analise">Em Análise</option>
                    <option value="orcada">Orçada / Enviada</option>
                    <option value="aprovada">Aprovada</option>
                    <option value="recusada">Recusada</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                  Detalhes da Proposta / Condições de Pagamento
                </label>
                <textarea
                  rows={4}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Ex: Prazo de entrega 15 dias úteis, 50% na aprovação e 50% na entrega, SEO incluso..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FCE7EF]/60 border border-[#B91345]/20 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendWhatsApp}
                  onChange={(e) => setSendWhatsApp(e.target.checked)}
                  className="mt-0.5 accent-[#B91345]"
                />
                <span className="text-xs text-[#1E184A]">
                  <strong>Enviar proposta pelo WhatsApp</strong> automaticamente ao salvar esta cotação.
                </span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {saving ? 'Salvando...' : sendWhatsApp ? 'Salvar e Enviar Cotação no WhatsApp' : 'Salvar Cotação'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
