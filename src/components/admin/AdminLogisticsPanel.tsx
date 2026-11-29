import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Plus, Save, Trash2, Truck } from 'lucide-react';
import { apiFetch, formatBRL } from '../../lib/api';
import type { PickupPoint, ShippingZone } from '../../types';

export function AdminLogisticsPanel() {
  const [minOrderValue, setMinOrderValue] = useState(50);
  const [defaultDeliveryDays, setDefaultDeliveryDays] = useState(7);
  const [freeDeliveryMaxKm, setFreeDeliveryMaxKm] = useState(5);
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingRules, setSavingRules] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // New Pickup Point form
  const [ptName, setPtName] = useState('');
  const [ptCity, setPtCity] = useState('Atibaia');
  const [ptState, setPtState] = useState('SP');
  const [ptNeighborhood, setPtNeighborhood] = useState('');
  const [ptAddress, setPtAddress] = useState('');
  const [ptHours, setPtHours] = useState('Seg a Sex: 09h às 18h');
  const [ptPhone, setPtPhone] = useState('');
  const [addingPoint, setAddingPoint] = useState(false);

  // New Shipping Zone form
  const [zName, setZName] = useState('');
  const [zCity, setZCity] = useState('Atibaia');
  const [zMaxKm, setZMaxKm] = useState('');
  const [zFee, setZFee] = useState('18');
  const [zDays, setZDays] = useState('7');
  const [addingZone, setAddingZone] = useState(false);

  useEffect(() => {
    loadLogistics();
  }, []);

  async function loadLogistics() {
    setLoading(true);
    try {
      const data = await apiFetch<{
        rules: { minOrderValue: number; defaultDeliveryDays: number; freeDeliveryMaxKm: number };
        pickupPoints: PickupPoint[];
        shippingZones: ShippingZone[];
      }>('/api/admin/logistics');
      setMinOrderValue(data.rules.minOrderValue);
      setDefaultDeliveryDays(data.rules.defaultDeliveryDays);
      setFreeDeliveryMaxKm(data.rules.freeDeliveryMaxKm);
      setPickupPoints(data.pickupPoints);
      setShippingZones(data.shippingZones);
    } catch (error) {
      console.error('Failed to load logistics:', error);
    } finally {
      setLoading(false);
    }
  }

  function showMsg(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  }

  async function handleSaveRules(e: React.FormEvent) {
    e.preventDefault();
    setSavingRules(true);
    try {
      await apiFetch('/api/admin/logistics/rules', {
        method: 'PUT',
        body: JSON.stringify({ minOrderValue, defaultDeliveryDays, freeDeliveryMaxKm }),
      });
      showMsg('Regras de prazo, pedido mínimo e raio de entrega grátis salvas!');
    } catch (err: any) {
      showMsg(err.message || 'Erro ao salvar regras.');
    } finally {
      setSavingRules(false);
    }
  }

  async function handleAddPickupPoint(e: React.FormEvent) {
    e.preventDefault();
    setAddingPoint(true);
    try {
      const res = await apiFetch<{ pickupPoint: PickupPoint }>('/api/admin/logistics/pickup-points', {
        method: 'POST',
        body: JSON.stringify({
          name: ptName,
          city: ptCity,
          state: ptState,
          neighborhood: ptNeighborhood,
          address: ptAddress,
          hours: ptHours,
          phone: ptPhone,
        }),
      });
      setPickupPoints((prev) => [...prev, res.pickupPoint]);
      setPtName('');
      setPtNeighborhood('');
      setPtAddress('');
      setPtPhone('');
      showMsg(`Ponto de retirada "${res.pickupPoint.name}" cadastrado em ${res.pickupPoint.city}!`);
    } catch (err: any) {
      showMsg(err.message || 'Erro ao cadastrar ponto.');
    } finally {
      setAddingPoint(false);
    }
  }

  async function handleTogglePickup(pt: PickupPoint) {
    await apiFetch(`/api/admin/logistics/pickup-points/${pt.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !pt.active }),
    });
    setPickupPoints((prev) => prev.map((p) => (p.id === pt.id ? { ...p, active: !p.active } : p)));
  }

  async function handleDeletePickup(id: number) {
    await apiFetch(`/api/admin/logistics/pickup-points/${id}`, { method: 'DELETE' });
    setPickupPoints((prev) => prev.filter((p) => p.id !== id));
    showMsg('Ponto de retirada removido.');
  }

  async function handleAddShippingZone(e: React.FormEvent) {
    e.preventDefault();
    setAddingZone(true);
    try {
      const res = await apiFetch<{ shippingZone: ShippingZone }>('/api/admin/logistics/shipping-zones', {
        method: 'POST',
        body: JSON.stringify({
          name: zName,
          city: zCity,
          maxKm: zMaxKm ? Number(zMaxKm) : null,
          fee: Number(zFee),
          estimatedDays: Number(zDays),
          isFreeLocal: Number(zFee) === 0,
        }),
      });
      setShippingZones((prev) => [...prev, res.shippingZone]);
      setZName('');
      setZMaxKm('');
      showMsg(`Região de frete "${res.shippingZone.name}" cadastrada!`);
    } catch (err: any) {
      showMsg(err.message || 'Erro ao cadastrar região de frete.');
    } finally {
      setAddingZone(false);
    }
  }

  async function handleToggleZone(zone: ShippingZone) {
    await apiFetch(`/api/admin/logistics/shipping-zones/${zone.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !zone.active }),
    });
    setShippingZones((prev) => prev.map((z) => (z.id === zone.id ? { ...z, active: !z.active } : z)));
  }

  async function handleDeleteZone(id: number) {
    await apiFetch(`/api/admin/logistics/shipping-zones/${id}`, { method: 'DELETE' });
    setShippingZones((prev) => prev.filter((z) => z.id !== id));
    showMsg('Região de frete removida.');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E184A] tracking-tight">
          Frete Regional, Motoboy & Pontos de Retirada
        </h1>
        <p className="text-sm text-[#1E184A]/60 mt-0.5">
          Configure o prazo da gráfica em SP (7 dias úteis), pedido mínimo de R$ 50,00, frete por região/km e pontos de retirada em Atibaia e outras cidades.
        </p>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-[#1E184A] text-white text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#F6C5D7] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Global Store Logistics Rules */}
      <form
        onSubmit={handleSaveRules}
        className="bg-white rounded-2xl border border-[#1E184A]/10 p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-[#1E184A]">Regras Gerais de Entrega e Pedido</h2>
            <p className="text-xs text-[#1E184A]/60">
              Essas regras são aplicadas automaticamente no carrinho, nas páginas SEO e na IA de atendimento no WhatsApp.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingRules}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {savingRules ? 'Salvando...' : 'Salvar Regras'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
              Pedido Mínimo (R$)
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={minOrderValue}
              onChange={(e) => setMinOrderValue(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
              Prazo Padrão (dias úteis)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={defaultDeliveryDays}
              onChange={(e) => setDefaultDeliveryDays(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1">
              Raio Entrega Grátis Local (km)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={freeDeliveryMaxKm}
              onChange={(e) => setFreeDeliveryMaxKm(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
            />
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Pickup Points (Atibaia + Other Cities) */}
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5 space-y-5">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#B91345]" />
            <div>
              <h2 className="text-base font-bold text-[#1E184A]">
                Pontos de Retirada Gratuita ({pickupPoints.length})
              </h2>
              <p className="text-xs text-[#1E184A]/60">
                Cadastre pontos em Atibaia e outras cidades (Bragança, Mairiporã, Jarinu, etc.).
              </p>
            </div>
          </div>

          <form onSubmit={handleAddPickupPoint} className="p-4 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 space-y-3">
            <p className="text-xs font-bold text-[#1E184A]">Novo Ponto de Retirada</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={ptName}
                onChange={(e) => setPtName(e.target.value)}
                placeholder="Nome (ex: Ponto Centro Bragança)"
                className="px-3 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={ptCity}
                  onChange={(e) => setPtCity(e.target.value)}
                  placeholder="Cidade"
                  className="col-span-2 px-3 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15"
                />
                <input
                  type="text"
                  maxLength={2}
                  value={ptState}
                  onChange={(e) => setPtState(e.target.value.toUpperCase())}
                  placeholder="UF"
                  className="px-2.5 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15 text-center font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={ptNeighborhood}
                onChange={(e) => setPtNeighborhood(e.target.value)}
                placeholder="Bairro"
                className="px-3 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15"
              />
              <input
                type="text"
                value={ptHours}
                onChange={(e) => setPtHours(e.target.value)}
                placeholder="Horário de atendimento"
                className="px-3 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15"
              />
            </div>
            <input
              type="text"
              required
              value={ptAddress}
              onChange={(e) => setPtAddress(e.target.value)}
              placeholder="Endereço completo"
              className="w-full px-3 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15"
            />
            <button
              type="submit"
              disabled={addingPoint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E184A] hover:bg-[#2A2262] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              {addingPoint ? 'Cadastrando...' : 'Adicionar Ponto de Retirada'}
            </button>
          </form>

          {loading ? (
            <p className="text-xs text-[#1E184A]/50">Carregando pontos...</p>
          ) : (
            <div className="space-y-2.5">
              {pickupPoints.map((pt) => (
                <div
                  key={pt.id}
                  className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                    pt.active ? 'bg-white border-[#1E184A]/12' : 'bg-[#F8F7FA] border-[#1E184A]/8 opacity-60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#1E184A]">{pt.name}</span>
                      <span className="text-[11px] font-semibold text-[#B91345]">
                        {pt.city}/{pt.state}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#1E184A]/70 mt-0.5">{pt.address}</p>
                    <p className="text-[11px] text-[#1E184A]/50 mt-0.5">{pt.hours}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePickup(pt)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        pt.active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-[#1E184A]/10 text-[#1E184A]/65'
                      }`}
                    >
                      {pt.active ? 'Ativo' : 'Pausado'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePickup(pt.id)}
                      className="p-1.5 rounded-lg text-[#1E184A]/45 hover:text-rose-600 hover:bg-rose-50"
                      title="Remover ponto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Regional Freight & Motoboy Zones */}
        <div className="bg-white rounded-2xl border border-[#1E184A]/10 p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#B91345]" />
            <div>
              <h2 className="text-base font-bold text-[#1E184A]">
                Cálculo de Frete por Região / Motoboy ({shippingZones.length})
              </h2>
              <p className="text-xs text-[#1E184A]/60">
                Defina taxa R$ 0,00 para bairros até 5 km e valores de motoboy/frete para demais regiões.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddShippingZone} className="p-4 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10 space-y-3">
            <p className="text-xs font-bold text-[#1E184A]">Nova Faixa / Região de Entrega</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={zName}
                onChange={(e) => setZName(e.target.value)}
                placeholder="Nome (ex: Atibaia Motoboy 5-15km)"
                className="px-3 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15"
              />
              <input
                type="text"
                required
                value={zCity}
                onChange={(e) => setZCity(e.target.value)}
                placeholder="Cidade / Região"
                className="px-3 py-2 text-xs bg-white rounded-xl border border-[#1E184A]/15"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#1E184A]/70 mb-1">
                  Frete (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={zFee}
                  onChange={(e) => setZFee(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white rounded-xl border border-[#1E184A]/15"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1E184A]/70 mb-1">
                  Raio máx (km)
                </label>
                <input
                  type="number"
                  min={0}
                  value={zMaxKm}
                  onChange={(e) => setZMaxKm(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 text-xs font-mono bg-white rounded-xl border border-[#1E184A]/15"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1E184A]/70 mb-1">
                  Prazo (dias)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={zDays}
                  onChange={(e) => setZDays(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white rounded-xl border border-[#1E184A]/15"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={addingZone}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E184A] hover:bg-[#2A2262] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              {addingZone ? 'Cadastrando...' : 'Adicionar Região de Frete'}
            </button>
          </form>

          {loading ? (
            <p className="text-xs text-[#1E184A]/50">Carregando regiões...</p>
          ) : (
            <div className="space-y-2.5">
              {shippingZones.map((zone) => (
                <div
                  key={zone.id}
                  className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                    zone.active ? 'bg-white border-[#1E184A]/12' : 'bg-[#F8F7FA] border-[#1E184A]/8 opacity-60'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1E184A]">{zone.name}</p>
                    <p className="text-[11px] text-[#1E184A]/60 mt-0.5 tabular-nums">
                      {zone.city}
                      {zone.maxKm ? ` · até ${zone.maxKm} km` : ''} · {zone.estimatedDays} dias úteis
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        zone.fee === 0 ? 'text-emerald-700' : 'text-[#B91345]'
                      }`}
                    >
                      {zone.fee === 0 ? 'Grátis' : formatBRL(zone.fee)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleZone(zone)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        zone.active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-[#1E184A]/10 text-[#1E184A]/65'
                      }`}
                    >
                      {zone.active ? 'Ativo' : 'Pausado'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteZone(zone.id)}
                      className="p-1.5 rounded-lg text-[#1E184A]/45 hover:text-rose-600 hover:bg-rose-50"
                      title="Remover região"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
