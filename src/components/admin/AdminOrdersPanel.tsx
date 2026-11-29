import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Truck,
  X,
} from 'lucide-react';
import {
  apiFetch,
  formatBRL,
  formatDateBR,
  formatPhoneDisplay,
  ORDER_PIPELINE_STEPS,
  ORDER_STATUS_META,
} from '../../lib/api';
import type { DashboardSummary, OrderRecord, OrderStatus } from '../../types';

interface AdminOrdersPanelProps {
  onOpenChatForPhone: (phone: string) => void;
}

export function AdminOrdersPanel({ onOpenChatForPhone }: AdminOrdersPanelProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Inspector form fields
  const [editStatus, setEditStatus] = useState<OrderStatus>('recebido');
  const [editPayment, setEditPayment] = useState<'pendente' | 'pago' | 'atrasado'>('pendente');
  const [editArtworkNote, setEditArtworkNote] = useState('');
  const [editTrackingCode, setEditTrackingCode] = useState('');
  const [notifyWhatsApp, setNotifyWhatsApp] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [sumData, ordData] = await Promise.all([
        apiFetch<DashboardSummary>('/api/admin/dashboard'),
        apiFetch<{ orders: OrderRecord[] }>('/api/admin/orders'),
      ]);
      setSummary(sumData);
      setOrders(ordData.orders);
    } catch (error) {
      console.error('Failed to load admin orders:', error);
    } finally {
      setLoading(false);
    }
  }

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 4000);
  }

  function openInspector(order: OrderRecord) {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditPayment(order.paymentStatus);
    setEditArtworkNote(order.artworkNote || '');
    setEditTrackingCode(order.trackingCode || '');
    setNotifyWhatsApp(true);
  }

  async function handleQuickStatusChange(order: OrderRecord, nextStatus: OrderStatus) {
    setSavingId(order.id);
    try {
      const res = await apiFetch<{ order: OrderRecord; notificationSent: boolean }>(
        `/api/admin/orders/${order.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus, notifyCustomer: true }),
        }
      );
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      if (selectedOrder?.id === order.id) {
        setSelectedOrder(res.order);
        setEditStatus(res.order.status);
      }
      const sumData = await apiFetch<DashboardSummary>('/api/admin/dashboard');
      setSummary(sumData);
      showToast(
        res.notificationSent
          ? `Pedido ${order.orderNumber} atualizado para "${ORDER_STATUS_META[nextStatus].label}" e cliente notificado no WhatsApp.`
          : `Pedido ${order.orderNumber} atualizado.`
      );
    } catch (err: any) {
      showToast(err.message || 'Erro ao atualizar pedido.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleInspectorSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingId(selectedOrder.id);
    try {
      const res = await apiFetch<{ order: OrderRecord; notificationSent: boolean }>(
        `/api/admin/orders/${selectedOrder.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: editStatus,
            paymentStatus: editPayment,
            artworkNote: editArtworkNote,
            trackingCode: editTrackingCode,
            notifyCustomer: notifyWhatsApp,
          }),
        }
      );
      setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? res.order : o)));
      setSelectedOrder(res.order);
      const sumData = await apiFetch<DashboardSummary>('/api/admin/dashboard');
      setSummary(sumData);
      showToast(
        res.notificationSent
          ? `Pedido ${res.order.orderNumber} salvo e notificação enviada via WhatsApp!`
          : `Pedido ${res.order.orderNumber} atualizado com sucesso.`
      );
    } catch (err: any) {
      showToast(err.message || 'Erro ao salvar pedido.');
    } finally {
      setSavingId(null);
    }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchStatus = statusFilter === 'todos' || o.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q);
      return matchStatus && matchSearch;
    });
  }, [orders, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E184A] tracking-tight">
            Gestão de Pedidos em Tempo Real
          </h1>
          <p className="text-sm text-[#1E184A]/60 mt-0.5">
            Atualize etapas da produção e dispare notificações automáticas para o WhatsApp do cliente.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#1E184A]/12 text-xs font-semibold text-[#1E184A] hover:bg-[#F8F7FA] self-start sm:self-auto whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar Lista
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

      {/* Clean KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5">
          <p className="text-xs font-medium text-[#1E184A]/60">Faturamento Total</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#1E184A] mt-1">
            {formatBRL(summary?.totalRevenue ?? 0)}
          </p>
          <p className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
            Lucro est.: {formatBRL(summary?.estimatedProfit ?? 0)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5">
          <p className="text-xs font-medium text-[#1E184A]/60">Pedidos em Produção</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#B91345] mt-1">
            {summary?.activeOrders ?? 0}
          </p>
          <p className="text-xs text-[#1E184A]/55 mt-1">Aguardando finalização</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5">
          <p className="text-xs font-medium text-[#1E184A]/60">Mensagens Não Lidas</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#1E184A] mt-1">
            {summary?.unreadChats ?? 0}
          </p>
          <p className="text-xs text-[#1E184A]/55 mt-1">Atendimento WhatsApp</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5">
          <p className="text-xs font-medium text-[#1E184A]/60">Cobranças / Cotações</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-rose-600 mt-1">
            {summary?.overdueReminders ?? 0}
            <span className="text-sm font-normal text-[#1E184A]/50"> / {summary?.pendingQuotes ?? 0}</span>
          </p>
          <p className="text-xs text-[#1E184A]/55 mt-1">
            Atrasadas · {summary?.pendingQuotes ?? 0} cotações digitais
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden">
        <div className="p-4 border-b border-[#1E184A]/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setStatusFilter('todos')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === 'todos'
                  ? 'bg-[#1E184A] text-white'
                  : 'text-[#1E184A]/70 hover:bg-[#F8F7FA]'
              }`}
            >
              Todos ({orders.length})
            </button>
            {ORDER_PIPELINE_STEPS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-[#B91345] text-white'
                    : 'text-[#1E184A]/70 hover:bg-[#F8F7FA]'
                }`}
              >
                {ORDER_STATUS_META[st].shortLabel} ({summary?.statusBreakdown?.[st] ?? 0})
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="w-4 h-4 text-[#1E184A]/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pedido ou cliente..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#F8F7FA] border border-[#1E184A]/12 focus:outline-none focus:border-[#B91345]"
            />
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E184A]/10 text-[11px] font-semibold text-[#1E184A]/55 bg-[#F8F7FA]/60">
                <th className="py-3 px-4">Pedido</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Impresso</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 px-4">Pagamento</th>
                <th className="py-3 px-4">Etapa (Auto WhatsApp)</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E184A]/8 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#1E184A]/55">
                    Carregando pedidos...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#1E184A]/55">
                    Nenhum pedido encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F8F7FA]/75 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openInspector(order)}
                        className="font-mono text-xs font-bold text-[#1E184A] hover:text-[#B91345] underline-offset-2 hover:underline"
                      >
                        {order.orderNumber}
                      </button>
                      <p className="text-[11px] text-[#1E184A]/50 tabular-nums">
                        {formatDateBR(order.createdAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-semibold text-[#1E184A]">{order.customerName}</p>
                      <p className="text-[11px] text-[#1E184A]/55 font-mono">
                        {formatPhoneDisplay(order.customerPhone)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <p className="text-xs font-semibold text-[#1E184A] truncate">{order.productName}</p>
                      <p className="text-[11px] text-[#1E184A]/55 truncate">
                        {order.quantity.toLocaleString('pt-BR')} un. ·{' '}
                        {order.deliveryMethod === 'retirada'
                          ? `Retirada: ${order.pickupPointName || 'Ponto Grátis'}`
                          : `Entrega: ${order.shippingZoneName || 'Motoboy'}`}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <p className="font-mono text-xs font-bold tabular-nums text-[#1E184A]">
                        {formatBRL(order.totalPrice)}
                      </p>
                      <p className="text-[11px] text-emerald-700 font-mono tabular-nums">
                        Lucro {formatBRL(order.totalPrice - order.unitCost)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          order.paymentStatus === 'pago'
                            ? 'text-emerald-700'
                            : order.paymentStatus === 'atrasado'
                              ? 'text-rose-600'
                              : 'text-amber-700'
                        }`}
                      >
                        {order.paymentStatus === 'pago'
                          ? 'Pago'
                          : order.paymentStatus === 'atrasado'
                            ? 'Atrasado'
                            : 'Pendente'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        value={order.status}
                        disabled={savingId === order.id}
                        onChange={(e) => handleQuickStatusChange(order, e.target.value as OrderStatus)}
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#1E184A]/15 bg-white text-[#1E184A] focus:outline-none focus:border-[#B91345]"
                      >
                        {ORDER_PIPELINE_STEPS.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_META[st].label}
                          </option>
                        ))}
                        <option value="cancelado">Cancelado</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenChatForPhone(order.customerPhone)}
                          title="Abrir conversa no WhatsApp"
                          className="p-2 rounded-lg text-[#1E184A]/70 hover:text-[#B91345] hover:bg-[#FCE7EF]/60 transition-colors"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openInspector(order)}
                          className="px-3 py-1.5 rounded-lg bg-[#F8F7FA] hover:bg-[#1E184A] hover:text-white text-xs font-semibold text-[#1E184A] transition-colors"
                        >
                          Detalhes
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

      {/* Order Detail Inspector Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#151036]/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="px-6 py-5 bg-[#1E184A] text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-mono text-[#F6C5D7]">{selectedOrder.orderNumber}</p>
                <h3 className="text-lg font-bold">{selectedOrder.customerName}</h3>
                <p className="text-xs text-white/70 font-mono">
                  {formatPhoneDisplay(selectedOrder.customerPhone)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInspectorSave} className="p-6 space-y-5 flex-1">
              <div className="p-4 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 space-y-1.5 text-xs">
                <p className="font-bold text-sm text-[#1E184A]">{selectedOrder.productName}</p>
                <p className="text-[#1E184A]/65">{selectedOrder.productSpecs}</p>
                <p className="text-[#1E184A]/80 pt-1">
                  <strong>
                    {selectedOrder.deliveryMethod === 'retirada' ? 'Retirada Grátis:' : 'Entrega / Frete:'}
                  </strong>{' '}
                  {selectedOrder.deliveryMethod === 'retirada'
                    ? selectedOrder.pickupPointName || 'Ponto Megaflood'
                    : `${selectedOrder.shippingZoneName || 'Motoboy'} (${selectedOrder.shippingFee === 0 ? 'Grátis' : formatBRL(selectedOrder.shippingFee)})`}
                </p>
                {selectedOrder.deliveryAddress && (
                  <p className="text-[#1E184A]/65">Endereço: {selectedOrder.deliveryAddress}</p>
                )}
                <div className="pt-2 flex justify-between border-t border-[#1E184A]/10 font-mono tabular-nums">
                  <span>Custo Futura: {formatBRL(selectedOrder.unitCost)}</span>
                  <span className="font-bold text-[#B91345]">
                    Venda: {formatBRL(selectedOrder.totalPrice)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                  Status do Projeto
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                >
                  {ORDER_PIPELINE_STEPS.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                  Situação do Pagamento
                </label>
                <select
                  value={editPayment}
                  onChange={(e) => setEditPayment(e.target.value as 'pendente' | 'pago' | 'atrasado')}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                >
                  <option value="pendente">Pendente</option>
                  <option value="pago">Pago</option>
                  <option value="atrasado">Atrasado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                  Código de Rastreio / Entrega
                </label>
                <div className="relative">
                  <Truck className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={editTrackingCode}
                    onChange={(e) => setEditTrackingCode(e.target.value)}
                    placeholder="Ex: BR849201945MF ou Motoboy"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                  Anotações de Pré-Impressão / Arte
                </label>
                <textarea
                  rows={3}
                  value={editArtworkNote}
                  onChange={(e) => setEditArtworkNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FCE7EF]/60 border border-[#B91345]/20 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyWhatsApp}
                  onChange={(e) => setNotifyWhatsApp(e.target.checked)}
                  className="mt-0.5 accent-[#B91345]"
                />
                <span className="text-xs text-[#1E184A]">
                  <strong>Notificar cliente via WhatsApp (Evolution API)</strong> automaticamente se o status do projeto mudar.
                </span>
              </label>

              <div className="pt-2 flex gap-2.5">
                <button
                  type="submit"
                  disabled={savingId === selectedOrder.id}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {savingId === selectedOrder.id ? 'Salvando...' : 'Salvar e Notificar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
