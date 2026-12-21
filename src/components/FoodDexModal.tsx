import { useEffect, useMemo, useState } from 'react';
import type { FoodDexEntry, FoodSpot } from '../../shared/types';
import { playSfx } from '../utils/sfx';
import { FoodSprite } from './FoodSprite';

type DexTab = 'all' | 'stamped' | 'want';

interface FoodDexModalProps {
  open: boolean;
  entries: FoodDexEntry[];
  onClose: () => void;
  onToggleSave: (spot: FoodSpot) => void;
  onToggleStamp: (spot: FoodSpot) => void;
  onUpdateNote: (spotId: string, note: string) => void;
}

export function FoodDexModal({
  open,
  entries,
  onClose,
  onToggleSave,
  onToggleStamp,
  onUpdateNote,
}: FoodDexModalProps) {
  const [tab, setTab] = useState<DexTab>('all');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const stats = useMemo(() => {
    const stamped = entries.filter((e) => e.stamped).length;
    const cuisines = new Set(entries.map((e) => e.spot.category)).size;
    return {
      saved: entries.length,
      stamped,
      cuisines,
      percent:
        entries.length > 0 ? Math.round((stamped / entries.length) * 100) : 0,
    };
  }, [entries]);

  const visibleEntries = useMemo(() => {
    if (tab === 'stamped') return entries.filter((e) => e.stamped);
    if (tab === 'want') return entries.filter((e) => !e.stamped);
    return entries;
  }, [entries, tab]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="food-dex-title"
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-[#3D2314]/65 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col border-4 border-[#3D2314] bg-[#FFFDF7] text-[#3D2314] shadow-[8px_8px_0_0_#3D2314]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-4 border-[#3D2314] bg-[#F6E7CB] px-4 py-3">
          <div className="flex items-center gap-2">
            <FoodSprite name="star" size={24} />
            <div>
              <h2
                id="food-dex-title"
                className="text-sm font-bold tracking-wider text-[#3D2314] sm:text-base"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                MY FOOD DEX
              </h2>
              <p className="text-xs font-semibold text-[#6B4226]">
                {stats.stamped} Stamped · {stats.saved} Saved · {stats.cuisines}{' '}
                {stats.cuisines === 1 ? 'Cuisine' : 'Cuisines'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onClose();
            }}
            aria-label="Close Food Dex"
            className="flex h-8 w-8 items-center justify-center border-2 border-[#3D2314] bg-[#FFFDF7] text-xs font-bold text-[#3D2314] hover:bg-[#FDEBC8]"
          >
            ✕
          </button>
        </div>

        {/* Progress Bar + Tabs */}
        <div className="border-b-2 border-[#3D2314] bg-[#FFF9ED] px-4 py-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#6B4226]">
            <span style={{ fontFamily: "'Silkscreen', monospace" }}>
              STAMP PROGRESS
            </span>
            <span style={{ fontFamily: "'Silkscreen', monospace" }}>
              {stats.percent}%
            </span>
          </div>
          <div className="mt-1.5 h-3.5 w-full overflow-hidden border-2 border-[#3D2314] bg-[#F6E7CB]">
            <div
              className="h-full bg-[#F48C06] transition-all duration-300"
              style={{ width: `${stats.percent}%` }}
            />
          </div>

          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter Food Dex entries"
            className="mt-3 flex gap-2"
          >
            {(
              [
                { id: 'all', label: `ALL (${entries.length})` },
                { id: 'stamped', label: `STAMPED (${stats.stamped})` },
                {
                  id: 'want',
                  label: `WANT TO TRY (${entries.length - stats.stamped})`,
                },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => {
                    playSfx('click');
                    setTab(item.id);
                  }}
                  className={`border-2 border-[#3D2314] px-2.5 py-1 text-[11px] font-bold transition-transform active:translate-y-0.5 ${
                    active
                      ? 'bg-[#3D2314] text-[#FFFDF7]'
                      : 'bg-[#FFFDF7] text-[#3D2314] hover:bg-[#F6E7CB]'
                  }`}
                  style={{ fontFamily: "'Silkscreen', monospace" }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Entries List */}
        <div className="flex-1 overflow-y-auto p-4">
          {visibleEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <FoodSprite
                name="ramen"
                size={44}
                className="animate-pixel-float"
              />
              <p
                className="mt-3 text-xs font-bold text-[#3D2314]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                {entries.length === 0
                  ? 'YOUR FOOD DEX IS EMPTY!'
                  : 'NO ENTRIES IN THIS TAB'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#6B4226]">
                {entries.length === 0
                  ? 'Click any restaurant on the map or list to save it to your notebook or stamp it visited.'
                  : 'Switch tabs or explore more spots around town to fill your dex.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {visibleEntries.map((entry) => (
                <li
                  key={entry.spot.id}
                  className="border-2 border-[#3D2314] bg-[#FFFDF7] p-3 shadow-[3px_3px_0_0_#3D2314]"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#3D2314] ${
                        entry.stamped ? 'bg-[#F48C06]' : 'bg-[#F6E7CB]'
                      }`}
                    >
                      <FoodSprite name={entry.spot.category} size={32} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-[#3D2314]">
                            {entry.spot.name}
                          </h3>
                          <p className="truncate text-xs text-[#6B4226]">
                            {entry.spot.cuisineLabel}
                            {entry.spot.address ? ` · ${entry.spot.address}` : ''}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <a
                            href={entry.spot.googleMapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => playSfx('click')}
                            className="border border-[#3D2314] bg-[#2D6A4F] px-2 py-1 text-[10px] font-bold text-[#FFFDF7] hover:bg-[#245740]"
                            style={{ fontFamily: "'Silkscreen', monospace" }}
                          >
                            MAPS ↗
                          </a>
                          <button
                            type="button"
                            onClick={() => onToggleStamp(entry.spot)}
                            className={`border border-[#3D2314] px-2 py-1 text-[10px] font-bold ${
                              entry.stamped
                                ? 'bg-[#F48C06] text-[#FFFDF7]'
                                : 'bg-[#F6E7CB] text-[#3D2314] hover:bg-[#FDEBC8]'
                            }`}
                            style={{ fontFamily: "'Silkscreen', monospace" }}
                          >
                            {entry.stamped ? '★ STAMPED' : 'STAMP'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSave(entry.spot)}
                            aria-label={`Remove ${entry.spot.name} from Food Dex`}
                            className="border border-[#3D2314] bg-[#FDE2E4] px-2 py-1 text-[10px] font-bold text-[#9D0208] hover:bg-[#F8C8CC]"
                            style={{ fontFamily: "'Silkscreen', monospace" }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      {/* Tasting Note Editor */}
                      <div className="mt-2">
                        <label
                          htmlFor={`dex-note-${entry.spot.id}`}
                          className="sr-only"
                        >
                          Tasting note for {entry.spot.name}
                        </label>
                        <input
                          id={`dex-note-${entry.spot.id}`}
                          type="text"
                          maxLength={140}
                          value={entry.note ?? ''}
                          onChange={(e) =>
                            onUpdateNote(entry.spot.id, e.target.value)
                          }
                          placeholder="Add a tasting note (e.g. must-try dish)..."
                          className="w-full border border-[#C9B18D] bg-[#FFF9ED] px-2 py-1 text-xs text-[#3D2314] placeholder-[#9B7A58] focus:border-[#3D2314] focus:bg-[#FFFDF7] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
