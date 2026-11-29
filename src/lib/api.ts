import type { OrderStatus } from '../types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiFetch<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    let errMsg = `Erro na requisição (${response.status})`;
    let errCode: string | undefined;
    if (contentType.includes('application/json')) {
      const body = await response.json().catch(() => null);
      if (body?.error) errMsg = body.error;
      if (body?.code) errCode = body.code;
    }
    const err = new Error(errMsg) as Error & { code?: string };
    err.code = errCode;
    throw err;
  }

  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0);
}

export function formatPhoneDisplay(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 13) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 12) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return raw;
}

export function formatShortTime(iso: string): string {
  if (!iso) return '';
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (sameDay) {
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  const normalized = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z';
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; shortLabel: string; step: number; textClass: string; bgClass: string }
> = {
  recebido: {
    label: 'Pedido Recebido',
    shortLabel: 'Recebido',
    step: 1,
    textClass: 'text-[#1E184A]',
    bgClass: 'bg-[#1E184A]/8',
  },
  arte_analise: {
    label: 'Arte em Análise',
    shortLabel: 'Arte',
    step: 2,
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
  },
  producao: {
    label: 'Em Produção',
    shortLabel: 'Produção',
    step: 3,
    textClass: 'text-[#B91345]',
    bgClass: 'bg-[#FCE7EF]',
  },
  acabamento: {
    label: 'Acabamento',
    shortLabel: 'Acabamento',
    step: 4,
    textClass: 'text-indigo-700',
    bgClass: 'bg-indigo-50',
  },
  enviado: {
    label: 'Enviado / Retirada',
    shortLabel: 'Enviado',
    step: 5,
    textClass: 'text-sky-700',
    bgClass: 'bg-sky-50',
  },
  entregue: {
    label: 'Entregue',
    shortLabel: 'Entregue',
    step: 6,
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
  },
  cancelado: {
    label: 'Cancelado',
    shortLabel: 'Cancelado',
    step: 0,
    textClass: 'text-rose-700',
    bgClass: 'bg-rose-50',
  },
};

export const ORDER_PIPELINE_STEPS: OrderStatus[] = [
  'recebido',
  'arte_analise',
  'producao',
  'acabamento',
  'enviado',
  'entregue',
];
