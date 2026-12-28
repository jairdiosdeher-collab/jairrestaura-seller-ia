import { useState } from 'react';
import { X } from 'lucide-react';
import { CHANNEL_LABELS } from '../../lib/constants';
import type { BusinessProfile, ChannelType, Contact, Product, Sale } from '../../types';

interface NewSaleModalProps {
  business: BusinessProfile;
  contacts: Contact[];
  products: Product[];
  defaultContactId?: string;
  onClose: () => void;
  onConfirm: (sale: Sale) => void;
}

export function NewSaleModal({
  business,
  contacts,
  products,
  defaultContactId,
  onClose,
  onConfirm,
}: NewSaleModalProps) {
  const [contactId, setContactId] = useState(defaultContactId || contacts[0]?.id || '');
  const [customContactName, setCustomContactName] = useState('');
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [amount, setAmount] = useState<number>(products[0]?.price || 0);
  const [channel, setChannel] = useState<ChannelType>('whatsapp');
  const [notes, setNotes] = useState('');
  const [verified, setVerified] = useState(false);

  function handleProductChange(id: string) {
    setProductId(id);
    const p = products.find((x) => x.id === id);
    if (p) setAmount(p.price);
  }

  function handleSubmit() {
    const selectedContact = contacts.find((c) => c.id === contactId);
    const selectedProduct = products.find((p) => p.id === productId);
    const contactName = selectedContact?.name || customContactName.trim();
    if (!contactName || amount <= 0 || !verified) return;

    onConfirm({
      id: `sale-${Date.now()}`,
      businessId: business.id,
      contactId: selectedContact?.id || '',
      contactName,
      productId: selectedProduct?.id || null,
      productName: selectedProduct?.name || 'Venta directa',
      amount: Number(amount),
      currency: business.currency,
      status: 'confirmada',
      channel,
      notes: notes.trim(),
      isDemo: false,
      createdAt: new Date().toISOString(),
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink">
            Registrar venta real confirmada
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-ink hover:bg-subtle cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {contacts.length > 0 ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Cliente en CRM</label>
              <select
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              >
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="">Otro cliente (escribir nombre)</option>
              </select>
            </div>
          ) : null}

          {(!contactId || contacts.length === 0) && (
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                Nombre del comprador
              </label>
              <input
                type="text"
                value={customContactName}
                onChange={(e) => setCustomContactName(e.target.value)}
                placeholder="Ej. Carlos Mendoza"
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">
              Producto o servicio
            </label>
            <select
              value={productId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.price.toLocaleString('es-CO')} {p.currency})
                </option>
              ))}
              <option value="">Otro concepto</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                Monto real ({business.currency})
              </label>
              <input
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-ink outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Canal</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as ChannelType)}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
              >
                {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">
              Referencia o nota de pago (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Transferencia verificada"
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
            />
          </div>

          <label className="flex items-start gap-2 text-xs text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
              className="mt-0.5 accent-[#0F4C81]"
            />
            Confirmo que este pago fue verificado realmente y no es un dato ficticio.
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-hairline px-4 py-2 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!verified || amount <= 0 || (!contactId && !customContactName.trim())}
            onClick={handleSubmit}
            className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer"
          >
            Confirmar venta
          </button>
        </div>
      </div>
    </div>
  );
}
