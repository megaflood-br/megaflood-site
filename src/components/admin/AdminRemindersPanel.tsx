import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { apiFetch, formatBRL, formatDateBR, formatPhoneDisplay } from '../../lib/api';
import type { ClientCRM, PaymentReminder } from '../../types';

export function AdminRemindersPanel() {
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [clients, setClients] = useState<ClientCRM[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'todos' | 'atrasado' | 'agendado' | 'enviado' | 'pago'>('todos');
  const [runningBatch, setRunningBatch] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // New reminder modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-10');
  const [recurrence, setRecurrence] = useState<'unico' | 'semanal' | 'quinzenal' | 'mensal'>('mensal');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [remData, cliData] = await Promise.all([
        apiFetch<{ reminders: PaymentReminder[] }>('/api/admin/reminders'),
        apiFetch<{ clients: ClientCRM[] }>('/api/admin/crm/clients'),
      ]);
      setReminders(remData.reminders);
      setClients(cliData.clients);
    } catch (error) {
      console.error('Failed to load reminders:', error);
    } finally {
      setLoading(false);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleSendSingle(reminder: PaymentReminder) {
    setSendingId(reminder.id);
    try {
      await apiFetch(`/api/admin/reminders/${reminder.id}/send`, { method: 'POST' });
      await loadData();
      showToast(`Lembrete de pagamento enviado no WhatsApp para ${reminder.clientName}.`);
    } catch (err: any) {
      showToast(err.message || 'Erro ao enviar lembrete.');
    } finally {
      setSendingId(null);
    }
  }

  async function handleRunDueBatch() {
    setRunningBatch(true);
    try {
      const res = await apiFetch<{ dispatchedCount: number }>('/api/admin/reminders/run-due', {
        method: 'POST',
      });
      await loadData();
      showToast(
        res.dispatchedCount > 0
          ? `${res.dispatchedCount} lembretes automáticos disparados via WhatsApp (Evolution API).`
          : 'Nenhum lembrete pendente para disparar no momento.'
      );
    } catch (err: any) {
      showToast(err.message || 'Erro ao executar automação.');
    } finally {
      setRunningBatch(false);
    }
  }

  async function handleMarkPaid(reminder: PaymentReminder) {
    try {
      await apiFetch(`/api/admin/reminders/${reminder.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'pago' }),
      });
      await loadData();
      showToast(
        reminder.recurrence !== 'unico'
          ? `Pagamento confirmado! Próximo ciclo (${reminder.recurrence}) agendado automaticamente.`
          : `Pagamento de ${reminder.clientName} marcado como pago.`
      );
    } catch (err: any) {
      showToast(err.message || 'Erro ao atualizar cobrança.');
    }
  }

  async function handleCreateReminder(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch('/api/admin/reminders', {
        method: 'POST',
        body: JSON.stringify({
          clientId: selectedClientId ? Number(selectedClientId) : null,
          clientName,
          clientPhone,
          description,
          amount: Number(amount),
          dueDate,
          recurrence,
        }),
      });
      setModalOpen(false);
      setSelectedClientId('');
      setClientName('');
      setClientPhone('');
      setDescription('');
      setAmount('');
      await loadData();
      showToast('Lembrete recorrente criado e pronto para automação via WhatsApp.');
    } catch (err: any) {
      showToast(err.message || 'Erro ao criar lembrete.');
    } finally {
      setCreating(false);
    }
  }

  const filtered = useMemo(
    () => reminders.filter((r) => filter === 'todos' || r.status === filter),
    [reminders, filter]
  );

  const overdueTotal = reminders
    .filter((r) => r.status === 'atrasado')
    .reduce((acc, r) => acc + r.amount, 0);
  const scheduledTotal = reminders
    .filter((r) => r.status === 'agendado' || r.status === 'enviado')
    .reduce((acc, r) => acc + r.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E184A] tracking-tight">
            Automação de Pagamentos Recorrentes
          </h1>
          <p className="text-sm text-[#1E184A]/60 mt-0.5">
            Evite atrasos com lembretes automáticos via WhatsApp para planos mensais, pacotes gráficos e parcelas.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            disabled={runningBatch}
            onClick={handleRunDueBatch}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E184A] hover:bg-[#2A2262] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <BellRing className="w-3.5 h-3.5 text-[#F6C5D7]" />
            {runningBatch ? 'Disparando...' : 'Disparar Pendentes via WhatsApp'}
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo Lembrete
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-3 rounded-xl bg-[#1E184A] text-white text-xs font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#F6C5D7] shrink-0" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5">
          <p className="text-xs font-medium text-[#1E184A]/60">Em Aberto / Agendado</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#1E184A] mt-1">
            {formatBRL(scheduledTotal)}
          </p>
          <p className="text-xs text-[#1E184A]/55 mt-1">Próximos vencimentos programados</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5">
          <p className="text-xs font-medium text-[#1E184A]/60">Em Atraso</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-rose-600 mt-1">
            {formatBRL(overdueTotal)}
          </p>
          <p className="text-xs text-[#1E184A]/55 mt-1">Prioridade de disparo WhatsApp</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5">
          <p className="text-xs font-medium text-[#1E184A]/60">Ciclos Ativos</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#B91345] mt-1">
            {reminders.filter((r) => r.recurrence !== 'unico').length}
          </p>
          <p className="text-xs text-[#1E184A]/55 mt-1">Renovação automática ao pagar</p>
        </div>
      </div>

      {/* Filter Bar + Table */}
      <div className="bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden">
        <div className="p-4 border-b border-[#1E184A]/10 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              ['todos', 'Todos'],
              ['atrasado', 'Atrasados'],
              ['agendado', 'Agendados'],
              ['enviado', 'Enviados'],
              ['pago', 'Pagos'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === key
                  ? 'bg-[#1E184A] text-white'
                  : 'text-[#1E184A]/70 hover:bg-[#F8F7FA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E184A]/10 text-[11px] font-semibold text-[#1E184A]/55 bg-[#F8F7FA]/70">
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Descrição / Recorrência</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 px-4">Vencimento</th>
                <th className="py-3 px-4">Situação</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E184A]/8 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#1E184A]/55">
                    Carregando cobranças...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#1E184A]/55">
                    Nenhuma cobrança nesta categoria.
                  </td>
                </tr>
              ) : (
                filtered.map((rem) => (
                  <tr key={rem.id} className="hover:bg-[#F8F7FA]/60">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1E184A]">{rem.clientName}</p>
                      <p className="font-mono text-[11px] text-[#1E184A]/55">
                        {formatPhoneDisplay(rem.clientPhone)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[280px]">
                      <p className="font-semibold text-[#1E184A]">{rem.description}</p>
                      <p className="text-[11px] text-[#1E184A]/55 capitalize">
                        Recorrência: {rem.recurrence}
                        {rem.lastSentAt ? ` · Último envio: ${formatDateBR(rem.lastSentAt)}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-[#1E184A]">
                      {formatBRL(rem.amount)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#1E184A]">
                      {formatDateBR(rem.dueDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-semibold ${
                          rem.status === 'pago'
                            ? 'text-emerald-700'
                            : rem.status === 'atrasado'
                              ? 'text-rose-600'
                              : rem.status === 'enviado'
                                ? 'text-[#B91345]'
                                : 'text-amber-700'
                        }`}
                      >
                        {rem.status === 'pago'
                          ? 'Pago'
                          : rem.status === 'atrasado'
                            ? 'Atrasado'
                            : rem.status === 'enviado'
                              ? 'Lembrete Enviado'
                              : 'Agendado'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {rem.status !== 'pago' && (
                          <>
                            <button
                              type="button"
                              disabled={sendingId === rem.id}
                              onClick={() => handleSendSingle(rem)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FCE7EF] hover:bg-[#B91345] text-[#B91345] hover:text-white font-semibold transition-colors"
                            >
                              <Send className="w-3 h-3" />
                              {sendingId === rem.id ? 'Enviando...' : 'WhatsApp'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(rem)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white font-semibold transition-colors"
                            >
                              <Check className="w-3 h-3" />
                              Pago
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Recurring Reminder Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#151036]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#1E184A] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#F6C5D7]" />
                <h3 className="text-sm font-bold">Novo Lembrete de Pagamento</h3>
              </div>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4 text-white/75" />
              </button>
            </div>

            <form onSubmit={handleCreateReminder} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                  Selecionar cliente do CRM (opcional)
                </label>
                <select
                  value={selectedClientId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedClientId(id);
                    const found = clients.find((c) => String(c.id) === id);
                    if (found) {
                      setClientName(found.name);
                      setClientPhone(found.phone);
                    }
                  }}
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                >
                  <option value="">Preencher manualmente</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({formatPhoneDisplay(c.phone)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                    Nome do Cliente
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#1E184A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#1E184A]/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                  Descrição da Cobrança
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex: Pacote Mensal Panfletos + Cartões"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#1E184A]/15"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                    Valor (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#1E184A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                    Vencimento
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-xl border border-[#1E184A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
                    Recorrência
                  </label>
                  <select
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as any)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[#1E184A]/15"
                  >
                    <option value="mensal">Mensal</option>
                    <option value="quinzenal">Quinzenal</option>
                    <option value="semanal">Semanal</option>
                    <option value="unico">Único</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold transition-colors"
              >
                {creating ? 'Agendando...' : 'Salvar Lembrete Recorrente'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
