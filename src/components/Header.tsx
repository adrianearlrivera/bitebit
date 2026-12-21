import { useMemo, useState } from 'react';
import { FoodSprite } from './FoodSprite';
import { isSfxEnabled, playSfx, setSfxEnabled } from '../utils/sfx';

interface HeaderProps {
  savedCount: number;
  stampedCount: number;
  activeSpotCount: number;
  onOpenGacha: () => void;
  onOpenDex: () => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'Morning pastry quest?';
  if (hour >= 11 && hour < 14) return 'Lunchtime nibble run?';
  if (hour >= 14 && hour < 17) return 'Afternoon caffeine buff?';
  if (hour >= 17 && hour < 21) return 'Evening snack quest?';
  return 'Late-night ramen raid?';
}

export function Header({
  savedCount,
  stampedCount,
  activeSpotCount,
  onOpenGacha,
  onOpenDex,
}: HeaderProps) {
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());
  const greeting = useMemo(() => getTimeGreeting(), []);

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxEnabled(next);
    setSfxOn(next);
    if (next) {
      playSfx('click');
    }
  };

  const handleOpenGacha = () => {
    playSfx('click');
    onOpenGacha();
  };

  const handleOpenDex = () => {
    playSfx('click');
    onOpenDex();
  };

  return (
    <header className="relative overflow-hidden border-b-4 border-[#3D2314] bg-[#F6E7CB] text-[#3D2314] shadow-[0_4px_0_0_rgba(61,35,20,0.12)]">
      {/* Subtle pixel-dither top accent stripe */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, #C44900 0 8px, #F48C06 8px 16px, #3D2314 16px 20px, #F6E7CB 20px 24px)',
        }}
      />

      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand + Greeting */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#3D2314] bg-[#FFFDF7] shadow-[3px_3px_0_0_#3D2314]">
            <FoodSprite
              name="ramen"
              size={34}
              className="animate-pixel-float"
            />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                className="text-xl font-bold tracking-wider text-[#3D2314] sm:text-2xl"
                style={{ fontFamily: "'Silkscreen', 'Pixelify Sans', monospace" }}
              >
                BITEBIT
              </h1>
              <span
                className="inline-block border-2 border-[#3D2314] bg-[#F48C06] px-1.5 py-0.5 text-[10px] font-bold tracking-widest text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                8-BIT EATS
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#6B4226] sm:text-sm">
              {greeting}
            </p>
          </div>
        </div>

        {/* Floating decorative sprites on wide screens */}
        <div
          aria-hidden="true"
          className="hidden items-center gap-4 opacity-90 xl:flex"
        >
          <FoodSprite name="coffee" size={24} className="animate-pixel-float" />
          <FoodSprite
            name="pizza"
            size={24}
            className="animate-pixel-float [animation-delay:0.4s]"
          />
          <FoodSprite
            name="sushi"
            size={24}
            className="animate-pixel-float [animation-delay:0.8s]"
          />
          <FoodSprite
            name="boba"
            size={24}
            className="animate-pixel-float [animation-delay:1.2s]"
          />
          <FoodSprite
            name="bakery"
            size={24}
            className="animate-pixel-float [animation-delay:1.6s]"
          />
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* SFX Toggle */}
          <button
            type="button"
            onClick={handleToggleSfx}
            aria-pressed={sfxOn}
            aria-label={sfxOn ? 'Mute 8-bit sound effects' : 'Enable 8-bit sound effects'}
            title={sfxOn ? '8-bit SFX: ON' : '8-bit SFX: OFF'}
            className={`inline-flex h-10 items-center gap-1.5 border-2 border-[#3D2314] px-2.5 text-xs font-bold transition-transform active:translate-y-0.5 ${
              sfxOn
                ? 'bg-[#2D6A4F] text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]'
                : 'bg-[#FFFDF7] text-[#3D2314] shadow-[2px_2px_0_0_#3D2314] hover:bg-[#FDEBC8]'
            }`}
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            <span aria-hidden="true" className="text-sm leading-none">
              {sfxOn ? '♪' : '✕'}
            </span>
            <span className="hidden sm:inline">{sfxOn ? 'SFX ON' : 'MUTED'}</span>
          </button>

          {/* Spin Gacha Button */}
          <button
            type="button"
            onClick={handleOpenGacha}
            disabled={activeSpotCount === 0}
            className="inline-flex h-10 items-center gap-1.5 border-2 border-[#3D2314] bg-[#F48C06] px-3 text-xs font-bold text-[#FFFDF7] shadow-[3px_3px_0_0_#3D2314] transition-transform hover:bg-[#E07A00] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            <FoodSprite name="gacha" size={20} />
            <span>SPIN GACHA</span>
          </button>

          {/* Food Dex Button */}
          <button
            type="button"
            onClick={handleOpenDex}
            title={`Food Dex: ${savedCount} saved, ${stampedCount} stamped`}
            className="inline-flex h-10 items-center gap-1.5 border-2 border-[#3D2314] bg-[#FFFDF7] px-3 text-xs font-bold text-[#3D2314] shadow-[3px_3px_0_0_#3D2314] transition-transform hover:bg-[#FDEBC8] active:translate-y-0.5"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            <FoodSprite name="star" size={18} />
            <span className="hidden xs:inline sm:inline">FOOD DEX</span>
            <span className="ml-0.5 inline-flex min-w-[20px] items-center justify-center border border-[#3D2314] bg-[#C44900] px-1 py-0.5 text-[10px] leading-none text-[#FFFDF7]">
              {savedCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
