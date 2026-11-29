import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Gift, Save } from 'lucide-react';
import { apiFetch, formatBRL, formatDateBR } from '../../lib/api';
import type { ClientCRM, LoyaltyTransaction, PricingSettings } from '../../types';

export function AdminLoyaltyPanel() {
  const [settings, setSettings] = useState<PricingSettings | null>(null);
  const [clients, setClients] = useState<ClientCRM[]>([]);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bonusClientId, setBonusClientId] = useState<number | null>(null);
  const [bonusAmount, setBonusAmount] = useState('100');
  const [bonusReason, setBonusReason] = useState('Bônus fidelidade recompra');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    loadLoyalty();
  }, []);

  async function loadLoyalty() {
    setLoading(true);
    try {
      const data = await apiFetch<{
        settings: PricingSettings;
        clients: ClientCRM[];
        transactions: LoyaltyTransaction[];
      }>('/api/admin/loyalty');
      setSettings(data.settings);
      setClients(data.clients);
      setTransactions(data.transactions);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveRules(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch('/api/admin/pricing/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setFeedback('Regras do Clube Megaflood atualizadas com sucesso.');
    } finally {
      setSaving(false);
    }
  }

  async function handleGrantBonus(e: React.FormEvent) {
    e.preventDefault();
    if (!bonusClientId) return;
    const pts = parseInt(bonusAmount, 10);
    if (!pts) return;
    try {
      await apiFetch(`/api/admin/crm/clients/${bonusClientId}`, {
        method: 'PATCH',
        body: JSON.stringify({ bonusPoints: pts, bonusReason }),
      });
      setBonusClientId(null);
      await loadLoyalty();
      setFeedback(`+${pts} pontos creditados com sucesso.`);
    } catch (err: any) {
      setFeedback(err.message || 'Erro ao creditar pontos.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E184A] tracking-tight">
          Clube Megaflood — Fidelidade & Retenção
        </h1>
        <p className="text-sm text-[#1E184A]/60 mt-0.5">
          Incentive recompras configurando o acúmulo de pontos, valor de resgate e bonificações para clientes recorrentes.
        </p>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Program Rules */}
      {settings && (
        <form
          onSubmit={handleSaveRules}
          className="bg-white rounded-2xl border border-[#1E184A]/10 p-6 grid grid-cols-1 md:grid-cols-3 gap-5 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
              Pontos gerados por R$ 1,00 gasto
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="20"
              value={settings.pointsPerReal}
              onChange={(e) =>
                setSettings({ ...settings, pointsPerReal: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#1E184A]/15"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
              Valor de desconto por ponto (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="2"
              value={settings.pointValueReais}
              onChange={(e) =>
                setSettings({ ...settings, pointValueReais: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#1E184A]/15"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="py-2.5 px-5 rounded-xl bg-[#1E184A] hover:bg-[#2A2262] text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Salvando...' : 'Salvar Regras de Fidelidade'}
          </button>
        </form>
      )}

      {/* Clients Ranking + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1E184A]/10 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1E184A] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#B91345]" />
              Ranking de Clientes Fidelizados
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E184A]/10 text-[11px] text-[#1E184A]/55 bg-[#F8F7FA]/70">
                  <th className="py-2.5 px-4">Cliente</th>
                  <th className="py-2.5 px-4">Nível</th>
                  <th className="py-2.5 px-4 text-right">Compras</th>
                  <th className="py-2.5 px-4 text-right">Saldo Pontos</th>
                  <th className="py-2.5 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E184A]/8">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#1E184A]/50">
                      Carregando clientes...
                    </td>
                  </tr>
                ) : (
                  clients.map((client) => (
                    <tr key={client.id} className="hover:bg-[#F8F7FA]/60">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#1E184A]">{client.name}</p>
                        <p className="text-[11px] text-[#1E184A]/55">
                          {client.company || client.email || 'Cliente direto'}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#B91345]">
                        {client.loyaltyTier}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1E184A]/75">
                        {formatBRL(client.totalSpent)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#1E184A]">
                        {client.loyaltyPoints.toLocaleString('pt-BR')} pts
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setBonusClientId(client.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCE7EF] hover:bg-[#B91345] text-[#B91345] hover:text-white font-semibold transition-colors"
                        >
                          <Gift className="w-3 h-3" />
                          Bonificar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ledger */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#1E184A]/10">
            <h2 className="text-sm font-bold text-[#1E184A]">Movimentações Recentes</h2>
          </div>
          <div className="divide-y divide-[#1E184A]/8 overflow-y-auto max-h-[420px]">
            {transactions.map((tx) => (
              <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[#1E184A] truncate">{tx.clientName}</p>
                  <p className="text-[11px] text-[#1E184A]/60 truncate">{tx.description}</p>
                  <p className="text-[10px] text-[#1E184A]/45 font-mono">{formatDateBR(tx.createdAt)}</p>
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
        </div>
      </div>

      {/* Bonus Points Modal */}
      {bonusClientId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#151036]/60 p-4">
          <form
            onSubmit={handleGrantBonus}
            className="w-full max-w-sm bg-white rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#1E184A]">Bonificar Pontos Fidelidade</h3>
            <div>
              <label className="block text-xs font-semibold text-[#1E184A]/75 mb-1">
                Quantidade de pontos
              </label>
              <input
                type="number"
                required
                value={bonusAmount}
                onChange={(e) => setBonusAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#1E184A]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1E184A]/75 mb-1">
                Motivo
              </label>
              <input
                type="text"
                required
                value={bonusReason}
                onChange={(e) => setBonusReason(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBonusClientId(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#F8F7FA] text-xs font-semibold text-[#1E184A]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#B91345] text-white text-xs font-semibold"
              >
                Creditar Pontos
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
