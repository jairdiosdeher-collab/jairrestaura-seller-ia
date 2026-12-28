import { useEffect, useRef, useState } from 'react';
import { Download, Lock, Plus, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import { COMMERCIAL_PLANS, ENGINE_LABELS, formatDateShort } from '../../lib/constants';
import { exportJsonFile, parseImportedWorkspace } from '../../lib/db';
import type {
  AIProvider,
  AIStatusResponse,
  BusinessProfile,
  UserRole,
  WorkspaceState,
} from '../../types';
import { PWAInstallButton } from '../PWAInstallButton';

interface SettingsViewProps {
  state: WorkspaceState;
  business: BusinessProfile;
  aiStatus: AIStatusResponse;
  onUpdateBusiness: (patch: Partial<BusinessProfile>) => void;
  onCreateBusiness: (name: string, sector: string, currency: string) => void;
  onSwitchBusiness: (id: string) => void;
  onReplaceState: (next: WorkspaceState) => void;
  onResetWorkspace: () => void;
}

interface AuthStatus {
  envConfigured: boolean;
  claimed: boolean;
  configured: boolean;
  authenticated: boolean;
  activeSessionsCount: number;
  serverlessMode?: boolean;
}

export function SettingsView({
  state,
  business,
  aiStatus,
  onUpdateBusiness,
  onCreateBusiness,
  onSwitchBusiness,
  onReplaceState,
  onResetWorkspace,
}: SettingsViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [newBizName, setNewBizName] = useState('');
  const [newBizSector, setNewBizSector] = useState('');
  const [newBizCurrency, setNewBizCurrency] = useState('COP');
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Optional Server Security Lock (token kept strictly in React memory)
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [passInput, setPassInput] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  async function refreshAuthStatus(token: string | null) {
    try {
      const res = await fetch('/api/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) setAuthStatus((await res.json()) as AuthStatus);
    } catch {
      setAuthStatus(null);
    }
  }

  useEffect(() => {
    refreshAuthStatus(sessionToken);
  }, [sessionToken]);

  async function handleClaimAdmin() {
    setAuthMessage(null);
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: passInput }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok) {
      setAuthMessage(data.error || 'No se pudo configurar la clave.');
      return;
    }
    setSessionToken(data.token || null);
    setPassInput('');
    setAuthMessage('Clave de administrador configurada y sesión iniciada en memoria.');
  }

  async function handleLoginAdmin() {
    setAuthMessage(null);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: passInput }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok) {
      setAuthMessage(data.error || 'Clave incorrecta.');
      return;
    }
    setSessionToken(data.token || null);
    setPassInput('');
    setAuthMessage('Sesión administrativa verificada.');
  }

  async function handleLogoutAdmin() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {},
    }).catch(() => {});
    setSessionToken(null);
    setAuthMessage('Sesión cerrada.');
  }

  function handleImport(file: File | undefined) {
    if (!file) return;
    setBackupNotice(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseImportedWorkspace(String(reader.result || ''));
        onReplaceState(parsed);
        setBackupNotice('Copia de seguridad restaurada correctamente en IndexedDB.');
      } catch (err) {
        setBackupNotice(
          err instanceof Error ? err.message : 'No se pudo leer el archivo JSON.',
        );
      }
    };
    reader.readAsText(file);
  }

  const geminiStatus =
    aiStatus.geminiStatus ||
    (aiStatus.geminiConfigured ? 'configurado_sin_verificar' : 'no_configurado');

  const aiOptions: Array<{ id: AIProvider; statusLabel: string; ready: boolean; detail: string }> = [
    {
      id: 'auto',
      statusLabel: 'Listo',
      ready: true,
      detail:
        geminiStatus === 'disponible'
          ? 'Usa Gemini (verificado en esta sesión) con respaldo automático al Motor Local.'
          : geminiStatus === 'fallo_reciente'
            ? 'Gemini falló en el último intento; usa el Motor Local gratuito automáticamente.'
            : geminiStatus === 'configurado_sin_verificar'
              ? 'GEMINI_API_KEY detectada (sin prueba reciente confirmada). Si falla o demora, responde el Motor Local.'
              : 'Usa el Motor Local gratuito (GEMINI_API_KEY no configurada en el servidor).',
    },
    {
      id: 'gemini',
      statusLabel:
        geminiStatus === 'disponible'
          ? 'Verificado'
          : geminiStatus === 'fallo_reciente'
            ? 'Fallo reciente'
            : geminiStatus === 'configurado_sin_verificar'
              ? 'Sin verificar'
              : 'Pendiente',
      ready: geminiStatus === 'disponible',
      detail:
        geminiStatus === 'disponible'
          ? 'Verificado con una respuesta real del servidor sin exponer credenciales en el navegador.'
          : geminiStatus === 'fallo_reciente'
            ? 'La última llamada falló o excedió el tiempo de espera; las consultas caen al Motor Local.'
            : geminiStatus === 'configurado_sin_verificar'
              ? 'Variable GEMINI_API_KEY presente en servidor, aún sin prueba exitosa registrada.'
              : 'Requiere configurar GEMINI_API_KEY en el servidor (opcional).',
    },
    {
      id: 'local',
      statusLabel: 'Listo',
      ready: true,
      detail: 'Gratuito, sin claves ni conexión externa y basado en tu catálogo y preguntas frecuentes.',
    },
    {
      id: 'ollama',
      statusLabel: aiStatus.ollamaConfigured ? 'Configurado' : 'Pendiente',
      ready: aiStatus.ollamaConfigured,
      detail: aiStatus.ollamaConfigured
        ? `Variable configurada para Ollama (${aiStatus.ollamaModel}).`
        : 'Configurable desde el entorno del servidor con OLLAMA_BASE_URL.',
    },
    {
      id: 'koboldcpp',
      statusLabel: aiStatus.koboldConfigured ? 'Configurado' : 'Pendiente',
      ready: aiStatus.koboldConfigured,
      detail: aiStatus.koboldConfigured
        ? 'Variable configurada para KoboldCpp.'
        : 'Configurable desde el entorno del servidor con KOBOLDCPP_BASE_URL.',
    },
    {
      id: 'custom',
      statusLabel: aiStatus.customConfigured ? 'Configurado' : 'Pendiente',
      ready: aiStatus.customConfigured,
      detail: aiStatus.customConfigured
        ? 'Variables de API compatible configuradas en servidor.'
        : 'Configurable desde el entorno con CUSTOM_AI_BASE_URL y CUSTOM_AI_API_KEY.',
    },
  ];

  const auditLogs = state.auditLogs.filter((a) => a.businessId === business.id).slice(0, 12);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Configuración, planes y seguridad
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Administra el motor de inteligencia artificial, negocios, roles, privacidad y copias de
            seguridad locales.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      {/* 1. AI Engine Selector */}
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">
          Motor de inteligencia artificial
        </h2>
        <p className="mt-1 text-xs text-muted-ink">
          Priorizamos motores gratuitos y locales. Todas las claves externas permanecen únicamente
          en el servidor.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {aiOptions.map((opt) => {
            const selected = business.aiProvider === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateBusiness({ aiProvider: opt.id })}
                className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                  selected
                    ? 'border-[#0F4C81] bg-[#0F4C81]/5 dark:border-blue-500 dark:bg-blue-500/10'
                    : 'border-hairline bg-canvas hover:bg-subtle/60'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">{ENGINE_LABELS[opt.id]}</span>
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap ${
                      opt.ready
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-muted-ink'
                    }`}
                  >
                    {opt.statusLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-secondary">{opt.detail}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Business Profile & Multi-business */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-7 space-y-4">
          <h2 className="font-display text-base font-semibold text-ink">Perfil del negocio activo</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Nombre comercial</label>
              <input
                type="text"
                value={business.name}
                onChange={(e) => onUpdateBusiness({ name: e.target.value })}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Director / Responsable</label>
              <input
                type="text"
                value={business.director}
                onChange={(e) => onUpdateBusiness({ director: e.target.value })}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Sector</label>
              <input
                type="text"
                value={business.sector}
                onChange={(e) => onUpdateBusiness({ sector: e.target.value })}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Moneda principal</label>
              <select
                value={business.currency}
                onChange={(e) => onUpdateBusiness({ currency: e.target.value })}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              >
                <option value="COP">COP (Peso colombiano)</option>
                <option value="USD">USD (Dólar)</option>
                <option value="MXN">MXN (Peso mexicano)</option>
                <option value="EUR">EUR (Euro)</option>
                <option value="PEN">PEN (Sol peruano)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Usuario activo</label>
              <input
                type="text"
                value={business.activeUserName}
                onChange={(e) => onUpdateBusiness({ activeUserName: e.target.value })}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Rol local</label>
              <select
                value={business.activeUserRole}
                onChange={(e) => onUpdateBusiness({ activeUserRole: e.target.value as UserRole })}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              >
                <option value="propietario">Propietario</option>
                <option value="administrador">Administrador</option>
                <option value="asesor">Asesor</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Aviso de privacidad</label>
            <textarea
              rows={2}
              value={business.privacyNotice}
              onChange={(e) => onUpdateBusiness({ privacyNotice: e.target.value })}
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-ink">
            Negocios administrados ({state.businesses.length})
          </h2>
          <div className="divide-y divide-hairline">
            {state.businesses.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-ink">{b.name}</div>
                  <div className="truncate text-xs text-muted-ink">{b.currency} · {b.director}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchBusiness(b.id)}
                  disabled={b.id === business.id}
                  className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer ${
                    b.id === business.id
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'border border-hairline bg-canvas text-ink hover:bg-subtle'
                  }`}
                >
                  {b.id === business.id ? 'Activo' : 'Cambiar'}
                </button>
              </div>
            ))}
          </div>
          <div className="border-t border-hairline pt-4 space-y-2.5">
            <div className="text-xs font-semibold text-ink">Agregar otro negocio</div>
            <input
              type="text"
              value={newBizName}
              onChange={(e) => setNewBizName(e.target.value)}
              placeholder="Nombre del nuevo negocio"
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newBizSector}
                onChange={(e) => setNewBizSector(e.target.value)}
                placeholder="Sector"
                className="flex-1 rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
              />
              <select
                value={newBizCurrency}
                onChange={(e) => setNewBizCurrency(e.target.value)}
                className="rounded-lg border border-hairline bg-canvas px-2 py-2 text-xs text-ink outline-none"
              >
                <option value="COP">COP</option>
                <option value="USD">USD</option>
                <option value="MXN">MXN</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <button
              type="button"
              disabled={!newBizName.trim()}
              onClick={() => {
                onCreateBusiness(newBizName.trim(), newBizSector.trim() || 'General', newBizCurrency);
                setNewBizName('');
                setNewBizSector('');
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F4C81] py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Crear espacio comercial
            </button>
          </div>
        </div>
      </section>

      {/* 3. Commercial Plans (No mandatory billing) */}
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">
          Planes comerciales configurables
        </h2>
        <p className="mt-1 text-xs text-muted-ink">
          No hay cobros obligatorios ni bloqueos durante el desarrollo. La cuenta gratuita mantiene
          todas las funciones locales disponibles.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {COMMERCIAL_PLANS.map((plan) => (
            <div key={plan.id} className="rounded-xl border border-hairline bg-canvas p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-ink">{plan.name}</h3>
                <span className="font-mono text-xs text-[#0F4C81] dark:text-blue-400">
                  {plan.priceLabel}
                </span>
              </div>
              <p className="mt-2 text-xs text-secondary">{plan.description}</p>
              <ul className="mt-3 space-y-1.5 text-xs text-secondary">
                {plan.features.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
              <div className="mt-4 border-t border-hairline pt-2.5 text-[11px] font-medium text-muted-ink">
                {plan.isActiveNow ? 'Plan activo actualmente' : `Límite: ${plan.recommendedLimitLabel}`}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Security, Sessions & Backups */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#0F4C81] dark:text-blue-400" />
            <h2 className="font-display text-base font-semibold text-ink">
              Seguridad y sesión administrativa
            </h2>
          </div>
          <p className="text-xs text-secondary">
            Puedes registrar una clave administrativa opcional cifrada con scrypt en el servidor
            (o definir ADMIN_PASSCODE en las variables del entorno). El token de sesión vive solo en
            memoria.
          </p>

          {authStatus && (
            <div className="text-xs text-muted-ink">
              Estado:{' '}
              <span className="font-medium text-ink">
                {authStatus.authenticated
                  ? 'Sesión verificada'
                  : authStatus.configured
                    ? 'Clave configurada (sin sesión activa)'
                    : 'Sin clave de administrador configurada aún'}
              </span>{' '}
              · Sesiones activas en servidor: {authStatus.activeSessionsCount}
            </div>
          )}

          {authStatus?.serverlessMode ? (
            <p className="rounded-lg bg-subtle px-3 py-2 text-xs text-secondary">
              Modo serverless detectado (Vercel): las sesiones administrativas en memoria no son
              persistentes entre ejecuciones. La protección de webhooks se gestiona mediante la
              variable de entorno WEBHOOK_SECRET.
            </p>
          ) : authStatus?.authenticated ? (
            <button
              type="button"
              onClick={handleLogoutAdmin}
              className="rounded-lg border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
            >
              Cerrar sesión administrativa
            </button>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder={
                  authStatus?.configured
                    ? 'Ingresa tu clave de administrador'
                    : 'Crear clave (mín. 8 caracteres)'
                }
                className="flex-1 rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
              />
              <button
                type="button"
                disabled={!passInput}
                onClick={authStatus?.configured ? handleLoginAdmin : handleClaimAdmin}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                {authStatus?.configured ? 'Verificar' : 'Configurar clave'}
              </button>
            </div>
          )}
          {authMessage && <p className="text-xs text-secondary">{authMessage}</p>}
        </div>

        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0F4C81] dark:text-blue-400" />
            <h2 className="font-display text-base font-semibold text-ink">
              Copias de seguridad y portabilidad
            </h2>
          </div>
          <p className="text-xs text-secondary">
            Todos tus datos se guardan localmente en IndexedDB. Exporta respaldos periódicos en
            JSON o restaura un archivo previo en cualquier dispositivo.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                exportJsonFile(
                  state,
                  `respaldo-jairrestaura-${new Date().toISOString().slice(0, 10)}.json`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar respaldo JSON
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => handleImport(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Restaurar JSON
            </button>

            <button
              type="button"
              onClick={() => setConfirmReset((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar datos
            </button>
          </div>

          {confirmReset && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              <span>¿Confirmas reiniciar el espacio local a los valores iniciales sin ventas?</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="font-medium underline cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetWorkspace();
                    setBackupNotice('Datos locales reiniciados.');
                  }}
                  className="rounded bg-red-700 px-2.5 py-1 font-semibold text-white cursor-pointer"
                >
                  Confirmar reinicio
                </button>
              </div>
            </div>
          )}

          {backupNotice && <p className="text-xs text-secondary">{backupNotice}</p>}
        </div>
      </section>

      {/* 5. Audit Log */}
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">
          Registro de actividad (Auditoría local)
        </h2>
        <div className="mt-4 divide-y divide-hairline">
          {auditLogs.map((a) => (
            <div key={a.id} className="flex items-start justify-between gap-4 py-2.5 text-xs">
              <div>
                <span className="font-semibold text-ink">{a.action}</span>{' '}
                <span className="text-secondary">— {a.detail}</span>
              </div>
              <div className="shrink-0 font-mono tabular-nums text-muted-ink">
                {formatDateShort(a.createdAt)} · {a.actor} ({a.role})
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
