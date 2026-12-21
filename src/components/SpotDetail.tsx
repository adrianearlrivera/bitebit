import { useEffect, useState } from 'react';
import type { FoodDexEntry, FoodSpot } from '../../shared/types';
import { playSfx } from '../utils/sfx';
import { FoodSprite } from './FoodSprite';
import { formatDistance } from './SpotCard';

interface SpotDetailProps {
  spot: FoodSpot;
  dexEntry?: FoodDexEntry;
  onClose: () => void;
  onToggleSave: (spot: FoodSpot) => void;
  onToggleStamp: (spot: FoodSpot) => void;
  onUpdateNote: (spotId: string, note: string) => void;
  onToast: (message: string) => void;
}

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function SpotDetail({
  spot,
  dexEntry,
  onClose,
  onToggleSave,
  onToggleStamp,
  onUpdateNote,
  onToast,
}: SpotDetailProps) {
  const saved = Boolean(dexEntry);
  const stamped = Boolean(dexEntry?.stamped);
  const [noteDraft, setNoteDraft] = useState<string>(dexEntry?.note ?? '');

  useEffect(() => {
    setNoteDraft(dexEntry?.note ?? '');
  }, [spot.id, dexEntry?.note]);

  const websiteHref = spot.website ? normalizeUrl(spot.website) : null;

  const handleCopyAddress = async () => {
    playSfx('click');
    const text = spot.address || `${spot.name} (${spot.lat.toFixed(5)}, ${spot.lon.toFixed(5)})`;
    try {
      await navigator.clipboard.writeText(text);
      onToast('Address copied to clipboard!');
    } catch {
      onToast('Could not copy address — select and copy manually.');
    }
  };

  const handleNoteChange = (value: string) => {
    setNoteDraft(value);
    if (saved) {
      onUpdateNote(spot.id, value);
    }
  };

  return (
    <article
      aria-label={`Details for ${spot.name}`}
      className="border-2 border-[#3D2314] bg-[#FFF5E1] p-3.5 text-[#3D2314] shadow-[4px_4px_0_0_#C44900]"
    >
      {/* Top header */}
      <div className="flex items-start gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center border-2 border-[#3D2314] bg-[#F48C06] shadow-[2px_2px_0_0_#3D2314]">
          <FoodSprite name={spot.category} size={40} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold leading-snug text-[#3D2314]">
                {spot.name}
              </h2>
              <p className="text-xs font-semibold text-[#C44900]">
                {spot.cuisineLabel} · {formatDistance(spot.distanceKm)} away
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onClose();
              }}
              aria-label="Close spot details"
              className="flex h-7 w-7 shrink-0 items-center justify-center border-2 border-[#3D2314] bg-[#FFFDF7] text-xs font-bold text-[#3D2314] hover:bg-[#F6E7CB]"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      {/* Address, Hours, Tags */}
      <div className="mt-3 space-y-1.5 border-y-2 border-dashed border-[#D6B88C] py-2.5 text-xs">
        {spot.address && (
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium text-[#3D2314]">
              <span className="font-bold text-[#7D5A3B]">Address: </span>
              {spot.address}
            </p>
            <button
              type="button"
              onClick={handleCopyAddress}
              className="shrink-0 border border-[#3D2314] bg-[#FFFDF7] px-1.5 py-0.5 text-[10px] font-bold text-[#3D2314] hover:bg-[#F6E7CB]"
              style={{ fontFamily: "'Silkscreen', monospace" }}
            >
              COPY
            </button>
          </div>
        )}

        {spot.openingHours && (
          <p className="font-medium text-[#3D2314]">
            <span className="font-bold text-[#7D5A3B]">Hours: </span>
            <span
              className={
                spot.openStatus === 'open'
                  ? 'font-bold text-[#2D6A4F]'
                  : spot.openStatus === 'closed'
                    ? 'font-bold text-[#9D0208]'
                    : ''
              }
            >
              {spot.openStatus === 'open'
                ? 'Open · '
                : spot.openStatus === 'closed'
                  ? 'Closed · '
                  : ''}
            </span>
            {spot.openingHours}
          </p>
        )}

        {spot.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {spot.tags.slice(0, 6).map((tag) => (
              <span
                key={tag}
                className="border border-[#3D2314] bg-[#FFFDF7] px-1.5 py-0.5 text-[10px] font-semibold text-[#6B4226]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Navigation & Contact Links */}
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={spot.googleMapsUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => playSfx('click')}
          className="inline-flex items-center gap-1 border-2 border-[#3D2314] bg-[#2D6A4F] px-2.5 py-1.5 text-[11px] font-bold text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314] hover:bg-[#245740]"
          style={{ fontFamily: "'Silkscreen', monospace" }}
        >
          GOOGLE MAPS ↗
        </a>
        <a
          href={spot.appleMapsUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => playSfx('click')}
          className="inline-flex items-center gap-1 border-2 border-[#3D2314] bg-[#FFFDF7] px-2.5 py-1.5 text-[11px] font-bold text-[#3D2314] shadow-[2px_2px_0_0_#3D2314] hover:bg-[#F6E7CB]"
          style={{ fontFamily: "'Silkscreen', monospace" }}
        >
          APPLE MAPS ↗
        </a>
        {websiteHref && (
          <a
            href={websiteHref}
            target="_blank"
            rel="noreferrer"
            onClick={() => playSfx('click')}
            className="inline-flex items-center gap-1 border-2 border-[#3D2314] bg-[#FFFDF7] px-2.5 py-1.5 text-[11px] font-bold text-[#3D2314] shadow-[2px_2px_0_0_#3D2314] hover:bg-[#F6E7CB]"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            WEBSITE ↗
          </a>
        )}
        {spot.phone && (
          <a
            href={`tel:${spot.phone.replace(/\s+/g, '')}`}
            onClick={() => playSfx('click')}
            className="inline-flex items-center gap-1 border-2 border-[#3D2314] bg-[#FFFDF7] px-2.5 py-1.5 text-[11px] font-bold text-[#3D2314] shadow-[2px_2px_0_0_#3D2314] hover:bg-[#F6E7CB]"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            CALL ☎
          </a>
        )}
      </div>

      {/* Save to Dex & Stamp Visited */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onToggleSave(spot)}
          aria-pressed={saved}
          className={`inline-flex items-center justify-center gap-1.5 border-2 border-[#3D2314] px-2.5 py-2 text-[11px] font-bold shadow-[2px_2px_0_0_#3D2314] transition-transform active:translate-y-0.5 ${
            saved
              ? 'bg-[#FDE2E4] text-[#9D0208]'
              : 'bg-[#FFFDF7] text-[#3D2314] hover:bg-[#F6E7CB]'
          }`}
          style={{ fontFamily: "'Silkscreen', monospace" }}
        >
          <FoodSprite name="heart" size={16} />
          <span>{saved ? 'SAVED IN DEX' : 'SAVE TO DEX'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleStamp(spot)}
          aria-pressed={stamped}
          className={`inline-flex items-center justify-center gap-1.5 border-2 border-[#3D2314] px-2.5 py-2 text-[11px] font-bold shadow-[2px_2px_0_0_#3D2314] transition-transform active:translate-y-0.5 ${
            stamped
              ? 'bg-[#F48C06] text-[#FFFDF7]'
              : 'bg-[#FFFDF7] text-[#3D2314] hover:bg-[#F6E7CB]'
          }`}
          style={{ fontFamily: "'Silkscreen', monospace" }}
        >
          <FoodSprite name="star" size={16} />
          <span>{stamped ? 'STAMPED ★' : 'STAMP VISITED'}</span>
        </button>
      </div>

      {/* Optional 1-line Tasting Note (shown once saved/stamped) */}
      {saved && (
        <div className="mt-2.5">
          <label
            htmlFor={`spot-note-${spot.id}`}
            className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#7D5A3B]"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            TASTING NOTE (AUTO-SAVED)
          </label>
          <input
            id={`spot-note-${spot.id}`}
            type="text"
            maxLength={140}
            value={noteDraft}
            onChange={(e) => handleNoteChange(e.target.value)}
            placeholder="e.g. Spicy miso ramen + crispy gyoza was 10/10!"
            className="w-full border-2 border-[#3D2314] bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-medium text-[#3D2314] placeholder-[#9B7A58] focus:bg-[#FFF9ED] focus:outline-none"
          />
        </div>
      )}
    </article>
  );
}
