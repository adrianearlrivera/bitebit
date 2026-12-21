import { useCallback, useEffect, useRef, useState } from 'react';
import type { FoodSpot } from '../../shared/types';
import { playSfx } from '../utils/sfx';
import { FoodSprite } from './FoodSprite';
import { formatDistance } from './SpotCard';

interface GachaModalProps {
  open: boolean;
  spots: FoodSpot[];
  isSaved: (spotId: string) => boolean;
  onClose: () => void;
  onViewOnMap: (spot: FoodSpot) => void;
  onToggleSave: (spot: FoodSpot) => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function GachaModal({
  open,
  spots,
  isSaved,
  onClose,
  onViewOnMap,
  onToggleSave,
}: GachaModalProps) {
  const [rolling, setRolling] = useState<boolean>(false);
  const [winner, setWinner] = useState<FoodSpot | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastIdRef = useRef<string | null>(null);

  const pickRandomSpot = useCallback((): FoodSpot | null => {
    if (spots.length === 0) return null;
    if (spots.length === 1) return spots[0];
    const pool = spots.filter((s) => s.id !== lastIdRef.current);
    const source = pool.length > 0 ? pool : spots;
    const picked = source[Math.floor(Math.random() * source.length)];
    lastIdRef.current = picked.id;
    return picked;
  }, [spots]);

  const rollGacha = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (spots.length === 0) {
      setWinner(null);
      setRolling(false);
      return;
    }

    playSfx('gacha');

    if (prefersReducedMotion()) {
      setRolling(false);
      setWinner(pickRandomSpot());
      return;
    }

    setRolling(true);
    setWinner(null);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const picked = pickRandomSpot();
      setWinner(picked);
      setRolling(false);
      playSfx('win');
    }, 850);
  }, [pickRandomSpot, spots.length]);

  useEffect(() => {
    if (!open) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    rollGacha();
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, rollGacha]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const winnerSaved = winner ? isSaved(winner.id) : false;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gacha-modal-title"
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-[#3D2314]/65 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md border-4 border-[#3D2314] bg-[#FFFDF7] text-[#3D2314] shadow-[8px_8px_0_0_#3D2314]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b-4 border-[#3D2314] bg-[#F48C06] px-4 py-3 text-[#FFFDF7]">
          <h2
            id="gacha-modal-title"
            className="text-sm font-bold tracking-wider sm:text-base"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            ★ CRAVING GACHA ★
          </h2>
          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onClose();
            }}
            aria-label="Close Craving Gacha"
            className="flex h-7 w-7 items-center justify-center border-2 border-[#3D2314] bg-[#FFFDF7] text-xs font-bold text-[#3D2314] hover:bg-[#F6E7CB]"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-5 text-center">
          {spots.length === 0 ? (
            <div className="py-6">
              <p className="text-sm font-semibold text-[#6B4226]">
                No spots match your current filters! Clear a filter to spin the gacha.
              </p>
            </div>
          ) : rolling ? (
            <div className="flex flex-col items-center py-6">
              <div className="flex h-24 w-24 items-center justify-center border-4 border-[#3D2314] bg-[#F6E7CB] shadow-[4px_4px_0_0_#3D2314]">
                <FoodSprite
                  name="gacha"
                  size={64}
                  className="animate-gacha-shake"
                />
              </div>
              <p
                className="mt-4 text-sm font-bold text-[#C44900]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                CRANKING CAPSULE...
              </p>
              <p className="mt-1 text-xs text-[#6B4226]">
                Rolling from {spots.length} local food spots
              </p>
            </div>
          ) : winner ? (
            <div className="flex flex-col items-center">
              <div className="mb-2 inline-flex items-center gap-1 border-2 border-[#3D2314] bg-[#FFE8A3] px-2.5 py-0.5 text-[10px] font-bold text-[#3D2314]">
                <FoodSprite name="sparkles" size={14} />
                <span style={{ fontFamily: "'Silkscreen', monospace" }}>
                  DESTINY ROLL ({spots.length} SPOTS)
                </span>
              </div>

              <div className="mt-1 flex h-20 w-20 items-center justify-center border-4 border-[#3D2314] bg-[#F48C06] shadow-[4px_4px_0_0_#3D2314]">
                <FoodSprite
                  name={winner.category}
                  size={52}
                  className="animate-pixel-bounce"
                />
              </div>

              <h3 className="mt-3 text-lg font-bold text-[#3D2314]">
                {winner.name}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-[#C44900]">
                {winner.cuisineLabel} · {formatDistance(winner.distanceKm)} away
              </p>
              {winner.address && (
                <p className="mt-1 max-w-xs text-xs text-[#6B4226]">
                  {winner.address}
                </p>
              )}

              {/* Actions */}
              <div className="mt-5 grid w-full grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={rollGacha}
                  className="inline-flex items-center justify-center gap-1.5 border-2 border-[#3D2314] bg-[#F48C06] px-3 py-2 text-xs font-bold text-[#FFFDF7] shadow-[3px_3px_0_0_#3D2314] hover:bg-[#C44900] active:translate-y-0.5"
                  style={{ fontFamily: "'Silkscreen', monospace" }}
                >
                  <FoodSprite name="gacha" size={16} />
                  <span>ROLL AGAIN</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    onViewOnMap(winner);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 border-2 border-[#3D2314] bg-[#2D6A4F] px-3 py-2 text-xs font-bold text-[#FFFDF7] shadow-[3px_3px_0_0_#3D2314] hover:bg-[#245740] active:translate-y-0.5"
                  style={{ fontFamily: "'Silkscreen', monospace" }}
                >
                  VIEW ON MAP
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSave(winner)}
                  className={`inline-flex items-center justify-center gap-1.5 border-2 border-[#3D2314] px-3 py-2 text-xs font-bold shadow-[3px_3px_0_0_#3D2314] active:translate-y-0.5 ${
                    winnerSaved
                      ? 'bg-[#FDE2E4] text-[#9D0208]'
                      : 'bg-[#FFFDF7] text-[#3D2314] hover:bg-[#F6E7CB]'
                  }`}
                  style={{ fontFamily: "'Silkscreen', monospace" }}
                >
                  <FoodSprite name="heart" size={15} />
                  <span>{winnerSaved ? 'SAVED' : 'SAVE TO DEX'}</span>
                </button>

                <a
                  href={winner.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => playSfx('click')}
                  className="inline-flex items-center justify-center gap-1.5 border-2 border-[#3D2314] bg-[#F6E7CB] px-3 py-2 text-xs font-bold text-[#3D2314] shadow-[3px_3px_0_0_#3D2314] hover:bg-[#FDEBC8]"
                  style={{ fontFamily: "'Silkscreen', monospace" }}
                >
                  DIRECTIONS ↗
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
