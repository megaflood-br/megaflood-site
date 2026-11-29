import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Mail, MessageSquare, Phone, ShieldCheck, User, X } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { AuthUser } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function CustomerAuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  // Default = passwordless WhatsApp OTP (no email needed for customers)
  // Secondary mode = Email + Password (used automatically by admin email or legacy accounts)
  const [mode, setMode] = useState<'whatsapp' | 'email'>('whatsapp');

  // WhatsApp OTP state
  const [waStep, setWaStep] = useState<'phone' | 'code'>('phone');
  const [waPhone, setWaPhone] = useState('');
  const [waName, setWaName] = useState('');
  const [waCode, setWaCode] = useState('');
  const [formattedWaPhone, setFormattedWaPhone] = useState('');
  const [sandboxHintCode, setSandboxHintCode] = useState<string | null>(null);

  // Email + Password state (Admin auto-routing + first-run setup)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode('whatsapp');
      setWaStep('phone');
      setWaCode('');
      setSandboxHintCode(null);
      setNeedsAdminSetup(false);
      setConfirmPassword('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleRequestWhatsAppCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        formattedPhone: string;
        sandboxCode?: string;
      }>('/api/auth/whatsapp/request-code', {
        method: 'POST',
        body: JSON.stringify({ phone: waPhone, name: waName }),
      });
      setFormattedWaPhone(res.formattedPhone || waPhone);
      setSandboxHintCode(res.sandboxCode || null);
      setWaStep('code');
      setWaCode('');
    } catch (err: any) {
      setError(err.message || 'Não foi possível enviar o código no WhatsApp.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyWhatsAppCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/whatsapp/verify-code', {
        method: 'POST',
        body: JSON.stringify({
          phone: waPhone,
          code: waCode,
          name: waName,
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Código inválido.');
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (needsAdminSetup) {
        if (password.length < 6) {
          setError('A senha deve ter pelo menos 6 caracteres.');
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('As senhas informadas não conferem.');
          setLoading(false);
          return;
        }
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/bootstrap-admin', {
          method: 'POST',
          body: JSON.stringify({
            name: 'Carlos — Megaflood',
            email,
            password,
          }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
        onClose();
        return;
      }

      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err: any) {
      if (err?.code === 'ADMIN_SETUP_REQUIRED') {
        setNeedsAdminSetup(true);
        setConfirmPassword('');
        setError(null);
      } else {
        setError(err.message || 'Não foi possível autenticar.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#151036]/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#1E184A]/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#1E184A]/10">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/mega_9f4bc9ae.png"
              alt="Megaflood"
              className="h-8 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#1E184A]/60 hover:text-[#1E184A] hover:bg-[#F8F7FA] transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {mode === 'whatsapp' ? (
            waStep === 'phone' ? (
              <form onSubmit={handleRequestWhatsAppCode} className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-[#1E184A]">Entrar com WhatsApp</h2>
                  <p className="text-xs text-[#1E184A]/65 mt-1 leading-relaxed">
                    Não precisa de e-mail nem senha. Enviamos um código na hora no seu WhatsApp para você consultar pedidos e pontos de fidelidade.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                    Seu WhatsApp com DDD
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                      placeholder="(11) 99999-9999"
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                    Seu nome (opcional no primeiro acesso)
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={waName}
                      onChange={(e) => setWaName(e.target.value)}
                      placeholder="Ex: Mariana Costa"
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  {loading ? 'Gerando código...' : 'Receber código no WhatsApp'}
                </button>

                <div className="pt-3 border-t border-[#1E184A]/10 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('email');
                      setError(null);
                    }}
                    className="text-xs font-semibold text-[#1E184A]/65 hover:text-[#B91345] transition-colors"
                  >
                    Entrar com e-mail e senha
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyWhatsAppCode} className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setWaStep('phone');
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E184A]/60 hover:text-[#1E184A]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Trocar número
                </button>

                <div>
                  <h2 className="text-lg font-bold text-[#1E184A]">Digite o código recebido</h2>
                  <p className="text-xs text-[#1E184A]/65 mt-1">
                    Enviamos um código de 6 dígitos para <strong className="text-[#1E184A]">{formattedWaPhone}</strong>.
                  </p>
                </div>

                {sandboxHintCode && (
                  <div className="p-3.5 rounded-xl bg-[#FCE7EF]/70 border border-[#B91345]/25 text-xs text-[#1E184A]">
                    <p className="font-semibold text-[#B91345]">Modo demonstração WhatsApp</p>
                    <p className="mt-0.5">
                      Código gerado agora:{' '}
                      <strong className="font-mono text-sm tracking-widest">{sandboxHintCode}</strong>
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                    Código de 6 dígitos
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={waCode}
                      onChange={(e) => setWaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full pl-10 pr-4 py-3 text-center text-lg font-mono font-bold tracking-[0.35em] rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || waCode.length !== 6}
                  className="w-full py-3 px-4 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {loading ? 'Validando...' : 'Validar código e entrar'}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRequestWhatsAppCode}
                  className="w-full py-2 text-xs font-semibold text-[#1E184A]/65 hover:text-[#1E184A]"
                >
                  Reenviar novo código
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {!needsAdminSetup && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('whatsapp');
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E184A]/60 hover:text-[#1E184A]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Voltar para acesso por WhatsApp
                </button>
              )}

              <div>
                <h2 className="text-lg font-bold text-[#1E184A]">Entrar com e-mail e senha</h2>
                <p className="text-xs text-[#1E184A]/65 mt-1">
                  Informe seu e-mail cadastrado para acessar sua conta.
                </p>
              </div>

              {needsAdminSetup && (
                <div className="p-4 rounded-xl bg-[#FCE7EF]/70 border border-[#B91345]/20">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1E184A]">
                    <ShieldCheck className="w-4 h-4 text-[#B91345]" />
                    <span>Primeiro acesso identificado</span>
                  </div>
                  <p className="text-xs text-[#1E184A]/75 mt-1 leading-relaxed">
                    Confirme sua senha abaixo para concluir a ativação e entrar automaticamente.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    readOnly={needsAdminSetup}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@empresa.com.br"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345] read-only:bg-[#F8F7FA]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                  {needsAdminSetup ? 'Defina sua senha de acesso' : 'Senha'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                  />
                </div>
              </div>

              {needsAdminSetup && (
                <div>
                  <label className="block text-xs font-semibold text-[#1E184A]/80 mb-1.5">
                    Confirmar senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#1E184A]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita a senha"
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#1E184A]/15 focus:outline-none focus:border-[#B91345]"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-[#B91345] hover:bg-[#9E0F3A] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {loading ? 'Processando...' : needsAdminSetup ? 'Ativar acesso e entrar' : 'Entrar'}
              </button>

              {needsAdminSetup && (
                <button
                  type="button"
                  onClick={() => {
                    setNeedsAdminSetup(false);
                    setConfirmPassword('');
                    setError(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-[#1E184A]/60 hover:text-[#1E184A]"
                >
                  Usar outro e-mail
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
