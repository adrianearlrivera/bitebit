import { describe, expect, it } from 'vitest';
import type { FoodCategory, SpriteName } from '../shared/types';
import {
  CATEGORY_META,
  getSpriteRects,
  spriteToSvgString,
} from '../src/sprites/pixelSprites';

const UI_SPRITES: readonly SpriteName[] = [
  'gacha',
  'heart',
  'star',
  'compass',
  'sparkles',
];

const ALL_SPRITES: readonly SpriteName[] = [
  ...(Object.keys(CATEGORY_META) as FoodCategory[]),
  ...UI_SPRITES,
];

describe('pixelSprites', () => {
  it('defines CATEGORY_META for all 12 FoodCategory values', () => {
    const categories = Object.keys(CATEGORY_META) as FoodCategory[];
    expect(categories).toHaveLength(12);
    for (const category of categories) {
      expect(CATEGORY_META[category].label.trim().length).toBeGreaterThan(0);
      expect(CATEGORY_META[category].sprite).toBe(category);
    }
  });

  it.each(ALL_SPRITES)(
    'renders non-empty, in-bounds 16x16 rects for sprite "%s"',
    (spriteName) => {
      const rects = getSpriteRects(spriteName);
      expect(rects.length).toBeGreaterThan(0);

      for (const rect of rects) {
        expect(Number.isInteger(rect.x)).toBe(true);
        expect(Number.isInteger(rect.y)).toBe(true);
        expect(Number.isInteger(rect.w)).toBe(true);

        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x).toBeLessThanOrEqual(15);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeLessThanOrEqual(15);
        expect(rect.w).toBeGreaterThanOrEqual(1);
        expect(rect.x + rect.w).toBeLessThanOrEqual(16);
        expect(rect.fill).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    },
  );

  it.each(ALL_SPRITES)(
    'serializes valid crisp 16x16 SVG string for sprite "%s"',
    (spriteName) => {
      const svg = spriteToSvgString(spriteName, 48);
      const rects = getSpriteRects(spriteName);

      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('viewBox="0 0 16 16"');
      expect(svg).toContain('width="48"');
      expect(svg).toContain('height="48"');

      const rectMatches = svg.match(/<rect\b[^>]*\/>/g) ?? [];
      expect(rectMatches).toHaveLength(rects.length);
    },
  );
});
