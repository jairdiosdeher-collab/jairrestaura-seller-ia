import { useState } from 'react';
import { ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { formatMoney, safeExternalUrl } from '../../lib/constants';
import type { BusinessProfile, Product, ProductType } from '../../types';
import { SafeImage } from '../SafeImage';

interface CatalogViewProps {
  business: BusinessProfile;
  products: Product[];
  onSaveProduct: (product: Product, isNew: boolean) => void;
  onDeleteProduct: (id: string) => void;
}

export function CatalogView({
  business,
  products,
  onSaveProduct,
  onDeleteProduct,
}: CatalogViewProps) {
  const [filterType, setFilterType] = useState<'todos' | ProductType>('todos');
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);

  const filtered = products.filter((p) => (filterType === 'todos' ? true : p.type === filterType));

  function openNew() {
    const now = new Date().toISOString();
    setIsNew(true);
    setEditing({
      id: `prod-${Date.now()}`,
      businessId: business.id,
      name: '',
      type: 'servicio',
      category: 'General',
      description: '',
      price: 0,
      currency: business.currency,
      stock: null,
      available: true,
      promotion: '',
      purchaseUrl: '',
      imageUrl: '',
      consultationsCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  function handleSave() {
    if (!editing || !editing.name.trim()) return;
    onSaveProduct(
      {
        ...editing,
        name: editing.name.trim(),
        price: Math.max(0, Number(editing.price) || 0),
        updatedAt: new Date().toISOString(),
      },
      isNew,
    );
    setEditing(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Catálogo comercial
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Única fuente de precios, disponibilidad y enlaces oficiales que consulta SELLER JAIR.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600"
        >
          <Plus className="h-3.5 w-3.5" />
          Agregar producto o servicio
        </button>
      </div>

      <div className="inline-flex rounded-lg bg-subtle p-1">
        {(['todos', 'producto', 'servicio'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              filterType === t ? 'bg-surface text-ink shadow-sm' : 'text-muted-ink hover:text-ink'
            }`}
          >
            {t === 'todos' ? 'Todos' : t === 'producto' ? 'Productos' : 'Servicios'}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-10 text-center">
          <p className="text-sm font-medium text-ink">Tu catálogo está vacío en esta categoría</p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Agregar primero
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const safeLink = safeExternalUrl(p.purchaseUrl);
            return (
              <div
                key={p.id}
                className="flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface"
              >
                <SafeImage
                  src={p.imageUrl}
                  alt={p.name}
                  className="aspect-[4/3] w-full border-b border-hairline"
                  fallbackLabel={p.name}
                />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-ink">
                    <span>
                      {p.type === 'servicio' ? 'Servicio' : 'Producto'} · {p.category}
                    </span>
                    <span
                      className={
                        p.available
                          ? 'font-medium text-teal-700 dark:text-teal-400'
                          : 'text-red-700 dark:text-red-400'
                      }
                    >
                      {p.available ? 'Disponible' : 'Pausado'}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-semibold text-ink">{p.name}</h3>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-secondary">
                    {p.description}
                  </p>

                  <div className="mt-4 flex items-baseline justify-between gap-2 border-t border-hairline pt-3">
                    <div>
                      <div className="font-mono text-lg font-semibold tabular-nums text-ink">
                        {formatMoney(p.price, p.currency)}
                      </div>
                      <div className="text-[11px] text-muted-ink">
                        {p.stock === null ? 'Cupos / digital' : `${p.stock} en existencia`}
                        {p.consultationsCount > 0 ? ` · ${p.consultationsCount} consultas` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded p-1.5 text-muted-ink hover:bg-subtle hover:text-ink"
                          aria-label="Enlace de compra"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsNew(false);
                          setEditing({ ...p });
                        }}
                        className="text-xs font-medium text-[#0F4C81] hover:underline cursor-pointer dark:text-blue-400"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(p.id)}
                        className="rounded p-1 text-muted-ink hover:text-red-600 cursor-pointer"
                        aria-label={`Eliminar ${p.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {p.promotion && (
                    <p className="mt-2 text-[11px] font-medium text-[#0F4C81] dark:text-blue-400">
                      Promoción: {p.promotion}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">
                {isNew ? 'Nuevo producto o servicio' : 'Editar registro del catálogo'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded p-1 text-muted-ink hover:bg-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">Nombre</label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-[#0F4C81]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">Tipo</label>
                <select
                  value={editing.type}
                  onChange={(e) =>
                    setEditing({ ...editing, type: e.target.value as ProductType })
                  }
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                >
                  <option value="servicio">Servicio</option>
                  <option value="producto">Producto</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">Categoría</label>
                <input
                  type="text"
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">Precio real</label>
                <input
                  type="number"
                  min={0}
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-ink outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Existencias (vacío = ilimitado)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editing.stock === null ? '' : editing.stock}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      stock: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-ink outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">Descripción</label>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Promoción vigente (opcional)
                </label>
                <input
                  type="text"
                  value={editing.promotion}
                  onChange={(e) => setEditing({ ...editing, promotion: e.target.value })}
                  placeholder="Ej. 10% de descuento por pronto pago"
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Enlace oficial de compra (https://...)
                </label>
                <input
                  type="url"
                  value={editing.purchaseUrl}
                  onChange={(e) => setEditing({ ...editing, purchaseUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">
                  URL de fotografía (opcional)
                </label>
                <input
                  type="text"
                  value={editing.imageUrl}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-secondary sm:col-span-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.available}
                  onChange={(e) => setEditing({ ...editing, available: e.target.checked })}
                  className="accent-[#0F4C81]"
                />
                Disponible para ofrecer por SELLER JAIR
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-hairline px-4 py-2 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!editing.name.trim()}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer"
              >
                Guardar registro
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
