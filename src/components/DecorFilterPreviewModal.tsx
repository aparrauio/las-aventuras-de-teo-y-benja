import { Check, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DecorFilterMode, SpriteAsset, SpriteSlotId } from '../types/game';
import { buildFilteredDecorCanvas, DECOR_FILTER_OPTIONS } from '../utils/decorFilters';

interface DecorFilterPreviewModalProps {
  sprites: Record<SpriteSlotId, SpriteAsset>;
  activeFilter: DecorFilterMode;
  decorForeground: boolean;
  initialLevel: 1 | 2;
  onSelectFilter: (mode: DecorFilterMode) => void;
  onToggleForeground: (enabled: boolean) => void;
  onClose: () => void;
}

const PREVIEW_DECOR_SLOTS: SpriteSlotId[] = [
  'decor_1',
  'decor_2',
  'decor_3',
  'decor_4',
  'decor_5',
  'sky_decor',
  'sky_decor_2',
];

export function DecorFilterPreviewModal({
  sprites,
  activeFilter,
  decorForeground,
  initialLevel,
  onSelectFilter,
  onToggleForeground,
  onClose,
}: DecorFilterPreviewModalProps) {
  const availableDecorSlots = useMemo(() => {
    const custom = PREVIEW_DECOR_SLOTS.filter((id) => sprites[id]?.isCustom);
    return custom.length > 0 ? custom : (['decor_1', 'decor_2', 'sky_decor'] as SpriteSlotId[]);
  }, [sprites]);

  const [selectedDecorSlot, setSelectedDecorSlot] = useState<SpriteSlotId>(
    availableDecorSlots[0] || 'decor_1'
  );
  const [previewLevel, setPreviewLevel] = useState<1 | 2>(initialLevel);
  const [filteredUrls, setFilteredUrls] = useState<Partial<Record<DecorFilterMode, string>>>({});

  useEffect(() => {
    if (!availableDecorSlots.includes(selectedDecorSlot)) {
      setSelectedDecorSlot(availableDecorSlots[0] || 'decor_1');
    }
  }, [availableDecorSlots, selectedDecorSlot]);

  // Render live filtered previews of the selected decorative drawing (e.g. rainbow)
  useEffect(() => {
    const src = sprites[selectedDecorSlot]?.dataUrl;
    if (!src) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const next: Partial<Record<DecorFilterMode, string>> = {};
      for (const opt of DECOR_FILTER_OPTIONS) {
        try {
          const canvas = buildFilteredDecorCanvas(img, opt.id, previewLevel);
          next[opt.id] = canvas.toDataURL('image/png');
        } catch {
          next[opt.id] = src;
        }
      }
      setFilteredUrls(next);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [previewLevel, selectedDecorSlot, sprites]);

  const bgUrl =
    previewLevel === 2
      ? sprites.background_2?.isCustom
        ? sprites.background_2.dataUrl
        : sprites.background?.dataUrl || sprites.background_2?.dataUrl
      : sprites.background?.dataUrl;

  const groundUrl =
    previewLevel === 2
      ? sprites.ground_2?.isCustom
        ? sprites.ground_2.dataUrl
        : sprites.ground?.dataUrl || sprites.ground_2?.dataUrl
      : sprites.ground?.dataUrl;

  const sampleEnemyUrl =
    previewLevel === 2 && sprites.level2_enemy_1?.isCustom
      ? sprites.level2_enemy_1.dataUrl
      : sprites.obstacle_ground_1?.dataUrl;

  const sampleHeroUrl = sprites.hero_run_1?.dataUrl;
  const samplePrizeUrl = sprites.collectible?.dataUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2.5 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                Vista previa de filtros para decorativos
              </h2>
              <p className="text-[11px] text-slate-500 sm:text-xs">
                Elige tu dibujo decorativo (por ejemplo, el arcoíris) y compara cómo resalta frente al héroe, enemigos y premios.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-3.5 sm:p-5">
          {/* Decor sprite picker + Level toggle */}
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-slate-600">Dibujo:</span>
              {availableDecorSlots.map((slotId) => {
                const selected = slotId === selectedDecorSlot;
                return (
                  <button
                    key={slotId}
                    type="button"
                    onClick={() => setSelectedDecorSlot(slotId)}
                    className={`flex h-11 w-11 items-center justify-center rounded-lg border-2 bg-slate-50 p-1 transition-all ${
                      selected
                        ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                    title={slotId}
                  >
                    <img
                      src={sprites[slotId]?.dataUrl}
                      alt={slotId}
                      className="max-h-full max-w-full object-contain"
                    />
                  </button>
                );
              })}
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPreviewLevel(1)}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  previewLevel === 1
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Fondo Nivel 1
              </button>
              <button
                type="button"
                onClick={() => setPreviewLevel(2)}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  previewLevel === 2
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Fondo Nivel 2
              </button>
            </div>
          </div>

          {/* 2x2 Filter Comparison Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {DECOR_FILTER_OPTIONS.map((opt) => {
              const selected = activeFilter === opt.id;
              const decorSrc = filteredUrls[opt.id] || sprites[selectedDecorSlot]?.dataUrl;

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectFilter(opt.id)}
                  className={`group flex flex-col overflow-hidden rounded-xl border-2 text-left transition-all ${
                    selected
                      ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-200'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {/* Mini Live Stage Scene */}
                  <div className="relative h-36 w-full overflow-hidden bg-sky-100 sm:h-40">
                    {/* Background */}
                    {bgUrl && (
                      <img
                        src={bgUrl}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    )}
                    {previewLevel === 2 && !sprites.background_2?.isCustom && sprites.background?.isCustom && (
                      <div className="absolute inset-0 bg-indigo-700/20" />
                    )}

                    {/* Decorative element in the back (the rainbow / selected decor) */}
                    {decorSrc && (
                      <img
                        src={decorSrc}
                        alt={opt.label}
                        className={`pointer-events-none absolute bottom-5 left-1/2 h-28 max-w-[65%] -translate-x-1/2 object-contain ${
                          opt.id === 'pixel' ? '[image-rendering:pixelated]' : ''
                        }`}
                      />
                    )}

                    {/* Soft horizon mist between background decor and ground */}
                    <div
                      className={`pointer-events-none absolute inset-x-0 bottom-6 h-8 bg-gradient-to-t ${
                        previewLevel === 2 ? 'from-indigo-900/25 to-transparent' : 'from-sky-50/45 to-transparent'
                      }`}
                    />

                    {/* Ground strip */}
                    <div className="absolute inset-x-0 bottom-0 h-7 overflow-hidden bg-emerald-500">
                      {groundUrl && (
                        <img
                          src={groundUrl}
                          alt=""
                          className="h-full w-full object-cover object-top"
                        />
                      )}
                    </div>

                    {/* Sample interactive elements at FULL vivid color for real contrast comparison */}
                    {sampleHeroUrl && (
                      <img
                        src={sampleHeroUrl}
                        alt="Héroe"
                        className="pointer-events-none absolute bottom-6 left-4 h-12 w-12 object-contain"
                      />
                    )}

                    {samplePrizeUrl && (
                      <div className="pointer-events-none absolute top-4 right-14 flex h-9 w-9 items-center justify-center rounded-full bg-amber-300/45 ring-2 ring-amber-400/70">
                        <img
                          src={samplePrizeUrl}
                          alt="Premio"
                          className="h-6 w-6 object-contain"
                        />
                      </div>
                    )}

                    {sampleEnemyUrl && (
                      <div className="pointer-events-none absolute right-5 bottom-6 flex flex-col items-center">
                        <img
                          src={sampleEnemyUrl}
                          alt="Enemigo"
                          className="h-11 w-11 object-contain"
                        />
                        <span className="-mt-1 h-2 w-10 rounded-full bg-red-600/40" />
                      </div>
                    )}

                    {/* Selected badge */}
                    {selected && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
                        <Check className="h-3 w-3" />
                        Activo
                      </span>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 sm:text-sm">{opt.label}</p>
                      <p className="text-[11px] text-slate-500">{opt.shortDesc}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Foreground bottom strip toggle */}
          <label className="mt-3.5 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-slate-800">
                Decorativos solo detrás del camino (recomendado)
              </p>
              <p className="text-[11px] text-slate-500">
                Oculta los decorativos pequeños del borde inferior para mantener la pantalla aún más limpia.
              </p>
            </div>
            <input
              type="checkbox"
              checked={!decorForeground}
              onChange={(e) => onToggleForeground(!e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-700 sm:text-sm"
          >
            Listo, aplicar al juego
          </button>
        </div>
      </div>
    </div>
  );
}
