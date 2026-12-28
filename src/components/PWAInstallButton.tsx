import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-subtle whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'w-full justify-center' : ''
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        Instalar aplicación
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-subtle whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'w-full justify-center' : ''
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          Instalar en iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className="w-full max-w-sm rounded-xl border border-hairline bg-surface p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-base font-semibold text-ink">Instalar en iPhone o iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-lg p-1 text-muted-ink hover:bg-subtle cursor-pointer"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-secondary">
                <li>1. Toca el botón Compartir en la barra de Safari.</li>
                <li>2. Selecciona Agregar a pantalla de inicio.</li>
                <li>3. Confirma con Agregar para usar Seller IA como aplicación.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#0F4C81] py-2.5 text-sm font-medium text-white hover:bg-[#0A3962] cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-700/30 bg-amber-700 px-3.5 py-2 text-xs font-medium text-white"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Modo sin conexión — tus datos locales siguen disponibles.</span>
    </div>
  );
}
