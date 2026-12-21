import type { FoodSpot } from '../../shared/types';
import { playSfx } from '../utils/sfx';
import { FoodSprite } from './FoodSprite';

interface SpotCardProps {
  spot: FoodSpot;
  selected: boolean;
  saved: boolean;
  stamped: boolean;
  onSelect: (spot: FoodSpot) => void;
}

export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.max(10, Math.round(distanceKm * 1000))}m`;
  }
  return `${distanceKm.toFixed(1)}km`;
}

export function SpotCard({
  spot,
  selected,
  saved,
  stamped,
  onSelect,
}: SpotCardProps) {
  const statusBadge =
    spot.openStatus === 'open'
      ? { label: 'OPEN', className: 'bg-[#2D6A4F] text-[#FFFDF7]' }
      : spot.openStatus === 'closed'
        ? { label: 'CLOSED', className: 'bg-[#9D0208] text-[#FFFDF7]' }
        : spot.openingHours
          ? { label: 'HOURS', className: 'bg-[#F6E7CB] text-[#3D2314]' }
          : null;

  return (
    <button
      type="button"
      onClick={() => {
        playSfx('click');
        onSelect(spot);
      }}
      aria-pressed={selected}
      className={`group flex w-full items-start gap-3 border-2 border-[#3D2314] p-3 text-left transition-all ${
        selected
          ? 'bg-[#FFF3DC] shadow-[4px_4px_0_0_#C44900] ring-2 ring-[#F48C06]'
          : 'bg-[#FFFDF7] shadow-[3px_3px_0_0_#3D2314] hover:-translate-y-0.5 hover:bg-[#FFF9ED]'
      }`}
    >
      {/* Pixel Sprite Tile */}
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#3D2314] ${
          selected ? 'bg-[#F48C06]' : 'bg-[#F6E7CB] group-hover:bg-[#FDEBC8]'
        }`}
      >
        <FoodSprite name={spot.category} size={32} />
      </div>

      {/* Main Info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-sm font-bold text-[#3D2314]">
            {spot.name}
          </h3>
          <span
            className="shrink-0 border border-[#3D2314] bg-[#F6E7CB] px-1.5 py-0.5 text-[10px] font-bold text-[#3D2314]"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            {formatDistance(spot.distanceKm)}
          </span>
        </div>

        <p className="mt-0.5 truncate text-xs font-medium text-[#6B4226]">
          {spot.cuisineLabel}
          {spot.address ? ` · ${spot.address}` : ''}
        </p>

        {/* Badges Row */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {statusBadge && (
            <span
              className={`inline-block border border-[#3D2314] px-1.5 py-0.5 text-[10px] font-bold leading-none ${statusBadge.className}`}
              style={{ fontFamily: "'Silkscreen', monospace" }}
            >
              {statusBadge.label}
            </span>
          )}

          {saved && (
            <span className="inline-flex items-center gap-1 border border-[#3D2314] bg-[#FDE2E4] px-1.5 py-0.5 text-[10px] font-bold text-[#9D0208]">
              <FoodSprite name="heart" size={12} />
              <span>Saved</span>
            </span>
          )}

          {stamped && (
            <span className="inline-flex items-center gap-1 border border-[#3D2314] bg-[#FFE8A3] px-1.5 py-0.5 text-[10px] font-bold text-[#3D2314]">
              <FoodSprite name="star" size={12} />
              <span>Stamped</span>
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
