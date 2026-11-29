import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Percent,
  Save,
  Upload,
} from 'lucide-react';
import { apiFetch, formatBRL, getAuthToken } from '../../lib/api';
import type { PricingSettings, ProductItem } from '../../types';

export function AdminCsvPricingPanel() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [settings, setSettings] = useState<PricingSettings>({
    globalMarginPercent: 48,
    categoryMargins: {},
    pointsPerReal: 1,
    pointValueReais: 0.05,
    autoNotifyOrderStatus: true,
    autoNotifyPaymentReminder: true,
    minOrderValue: 50,
    defaultDeliveryDays: 7,
    freeDeliveryMaxKm: 5,
    openaiEnabled: true,
    openaiModel: 'gpt-4o-mini',
    openaiSystemPrompt: '',
  });
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editingMargins, setEditingMargins] = useState<Record<number, string>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadPricing();
  }, []);

  async function loadPricing() {
    setLoading(true);
    try {
      const data = await apiFetch<{ settings: PricingSettings; products: ProductItem[] }>(
        '/api/admin/pricing'
      );
      setSettings(data.settings);
      setProducts(data.products);
      const map: Record<number, string> = {};
      for (const p of data.products) {
        map[p.id] = p.customMarginPercent !== null ? String(p.customMarginPercent) : '';
      }
      setEditingMargins(map);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao carregar tabela de preços.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    try {
      const data = await apiFetch<{ settings: PricingSettings; products: ProductItem[] }>(
        '/api/admin/pricing/settings',
        {
          method: 'PUT',
          body: JSON.stringify(settings),
        }
      );
      setSettings(data.settings);
      setProducts(data.products);
      setFeedback({
        type: 'ok',
        text: 'Margens atualizadas! Os preços da loja Megaflood já foram recalculados automaticamente.',
      });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao salvar margens.' });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveProductMargin(product: ProductItem) {
    const rawVal = (editingMargins[product.id] ?? '').trim();
    const customMarginPercent = rawVal === '' ? null : Number(rawVal);

    try {
      const res = await apiFetch<{ product: ProductItem }>(
        `/api/admin/pricing/products/${product.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ customMarginPercent }),
        }
      );
      setProducts((prev) => prev.map((p) => (p.id === product.id ? res.product : p)));
      setFeedback({
        type: 'ok',
        text: `Margem de "${product.name}" salva (${res.product.effectiveMarginPercent}% → ${formatBRL(res.product.salePrice)}).`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao salvar margem do item.' });
    }
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setFeedback(null);
    try {
      const csvContent = await file.text();
      const res = await apiFetch<{
        importedCount: number;
        warnings: string[];
        products: ProductItem[];
      }>('/api/admin/pricing/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csvContent }),
      });
      setProducts(res.products);
      setFeedback({
        type: 'ok',
        text: `${res.importedCount} produtos importados da tabela CSV Futura com preços de venda calculados!`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Falha ao importar arquivo CSV.' });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDownloadSampleCsv() {
    try {
      const token = getAuthToken();
      const resp = await fetch('/api/admin/pricing/sample-csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tabela-futura-megaflood.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível baixar o CSV modelo.' });
    }
  }

  const categories = Array.from(new Set(products.map((p) => p.category)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E184A] tracking-tight">
            Calculadora CSV Futura & Margem de Lucro
          </h1>
          <p className="text-sm text-[#1E184A]/60 mt-0.5">
            Importe a tabela CSV da gráfica fornecedora e defina seu ganho percentual global, por categoria ou por produto.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#1E184A]/15 text-xs font-semibold text-[#1E184A] hover:bg-[#F8F7FA] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Baixar CSV Modelo
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            {importing ? 'Importando CSV...' : 'Importar Tabela CSV Futura'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Margin Controls Card */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white rounded-2xl border border-[#1E184A]/10 p-6 space-y-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-[#1E184A] flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-[#B91345]" />
                Margem de Lucro Padrão (Global)
              </label>
              <span className="text-xl font-extrabold font-mono tabular-nums text-[#B91345]">
                +{settings.globalMarginPercent}%
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={200}
              step={1}
              value={settings.globalMarginPercent}
              onChange={(e) =>
                setSettings((s) => ({ ...s, globalMarginPercent: Number(e.target.value) }))
              }
              className="w-full accent-[#B91345]"
            />
            <p className="text-xs text-[#1E184A]/55">
              Fórmula: <span className="font-mono">Preço Venda = Custo Futura × (1 + Margem%)</span>
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {categories.map((cat) => (
              <div key={cat} className="p-3 rounded-xl bg-[#F8F7FA] border border-[#1E184A]/10">
                <label className="block text-[11px] font-semibold text-[#1E184A]/70 truncate">
                  {cat}
                </label>
                <div className="mt-1.5 flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={settings.categoryMargins[cat] ?? ''}
                    placeholder={String(settings.globalMarginPercent)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSettings((prev) => {
                        const next = { ...prev.categoryMargins };
                        if (val === '') {
                          delete next[cat];
                        } else {
                          next[cat] = Number(val);
                        }
                        return { ...prev, categoryMargins: next };
                      });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white rounded-lg border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                  />
                  <span className="text-xs font-semibold text-[#1E184A]/60">%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-[#1E184A]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#1E184A]/60 flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-[#1E184A]/45" />
            Aceita delimitador ponto-e-vírgula (;) ou vírgula (,) no formato padrão exportado pela Futura.
          </p>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E184A] hover:bg-[#2A2262] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {savingSettings ? 'Aplicando...' : 'Aplicar Margens na Loja'}
          </button>
        </div>
      </form>

      {/* Price Table */}
      <div className="bg-white rounded-2xl border border-[#1E184A]/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E184A]/10 text-[11px] font-semibold text-[#1E184A]/55 bg-[#F8F7FA]/70">
                <th className="py-3 px-4">SKU / Produto</th>
                <th className="py-3 px-4">Especificações</th>
                <th className="py-3 px-4 text-right">Custo Futura</th>
                <th className="py-3 px-4 text-center">Margem Item (%)</th>
                <th className="py-3 px-4 text-right">Margem Aplicada</th>
                <th className="py-3 px-4 text-right">Preço de Venda</th>
                <th className="py-3 px-4 text-right">Lucro Líquido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E184A]/8 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#1E184A]/55">
                    Carregando tabela CSV...
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  // Live preview with unsaved global/category sliders
                  const draftCustom = editingMargins[product.id];
                  const effectiveMargin =
                    draftCustom !== undefined && draftCustom.trim() !== ''
                      ? Number(draftCustom)
                      : settings.categoryMargins[product.category] !== undefined
                        ? settings.categoryMargins[product.category]
                        : settings.globalMarginPercent;
                  const liveSalePrice =
                    Math.round(product.supplierCost * (1 + effectiveMargin / 100) * 100) / 100;
                  const liveProfit = Math.round((liveSalePrice - product.supplierCost) * 100) / 100;

                  return (
                    <tr key={product.id} className="hover:bg-[#F8F7FA]/60">
                      <td className="py-3.5 px-4">
                        <p className="font-mono text-[11px] text-[#B91345] font-semibold">
                          {product.sku}
                        </p>
                        <p className="font-bold text-[#1E184A] mt-0.5">{product.name}</p>
                        <p className="text-[11px] text-[#1E184A]/55">{product.category}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#1E184A]/70">
                        <p>{product.format} · {product.paper}</p>
                        <p className="text-[11px] text-[#1E184A]/55">
                          {product.quantity.toLocaleString('pt-BR')} un. · {product.finish}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1E184A]/80">
                        {formatBRL(product.supplierCost)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={500}
                            placeholder="Padrão"
                            value={editingMargins[product.id] ?? ''}
                            onChange={(e) =>
                              setEditingMargins((prev) => ({
                                ...prev,
                                [product.id]: e.target.value,
                              }))
                            }
                            className="w-20 px-2 py-1 text-xs font-mono text-center rounded-lg border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveProductMargin(product)}
                            className="px-2.5 py-1 rounded-lg bg-[#1E184A]/8 hover:bg-[#1E184A] hover:text-white text-[11px] font-semibold text-[#1E184A] transition-colors"
                          >
                            OK
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#1E184A]">
                        +{effectiveMargin}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-extrabold text-[#B91345]">
                        {formatBRL(liveSalePrice)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                        +{formatBRL(liveProfit)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
