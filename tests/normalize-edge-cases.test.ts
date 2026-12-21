import { describe, expect, it } from 'vitest';
import {
  assignQuests,
  detectCategory,
  distanceKm,
  normalizeElements,
  parseOpenStatus,
  type OverpassElement,
} from '../worker/normalize';

describe('distanceKm', () => {
  it('returns 0 for identical coordinates', () => {
    expect(distanceKm(54.5973, -5.9301, 54.5973, -5.9301)).toBe(0);
  });

  it('computes accurate Haversine distance between Belfast and Dublin (~141 km)', () => {
    const km = distanceKm(54.5973, -5.9301, 53.3498, -6.2603);
    expect(km).toBeGreaterThan(135);
    expect(km).toBeLessThan(148);
  });

  it('is symmetric regardless of point order', () => {
    const ab = distanceKm(51.5074, -0.1278, 48.8566, 2.3522);
    const ba = distanceKm(48.8566, 2.3522, 51.5074, -0.1278);
    expect(ab).toBeCloseTo(ba, 10);
  });
});

describe('detectCategory', () => {
  it('detects ramen / pho / udon / noodle spots', () => {
    expect(detectCategory({ name: 'Ichiran', cuisine: 'ramen' })).toBe('ramen');
    expect(detectCategory({ name: 'Pho 24', amenity: 'restaurant' })).toBe('ramen');
    expect(detectCategory({ name: 'Marugame Udon', amenity: 'restaurant' })).toBe('ramen');
    expect(detectCategory({ name: 'Laksa House', cuisine: 'noodles' })).toBe('ramen');
  });

  it('detects bubble tea / boba spots', () => {
    expect(detectCategory({ name: 'Tiger Sugar', amenity: 'cafe' })).toBe('boba');
    expect(detectCategory({ name: 'Happy Cup', cuisine: 'bubble_tea' })).toBe('boba');
    expect(detectCategory({ name: 'Boba Lab', amenity: 'fast_food' })).toBe('boba');
  });

  it('detects bakery / patisserie / croissant spots', () => {
    expect(detectCategory({ name: 'Maison Kayser', shop: 'bakery' })).toBe('bakery');
    expect(detectCategory({ name: 'La Pâtisserie', amenity: 'cafe' })).toBe('bakery');
    expect(detectCategory({ name: 'Croissant Co.', amenity: 'cafe' })).toBe('bakery');
  });

  it('detects gelato and ice cream spots', () => {
    expect(detectCategory({ name: 'Amorino', cuisine: 'gelato' })).toBe('icecream');
    expect(detectCategory({ name: 'Scoops', amenity: 'ice_cream' })).toBe('icecream');
  });

  it('detects sushi, tacos, pizza, burgers, coffee, and bento', () => {
    expect(detectCategory({ name: 'Sushi Yasuda', amenity: 'restaurant' })).toBe('sushi');
    expect(detectCategory({ name: 'El Pastor Taquería', amenity: 'restaurant' })).toBe('taco');
    expect(detectCategory({ name: 'Lombardi Pizzeria', amenity: 'restaurant' })).toBe('pizza');
    expect(detectCategory({ name: 'Honest Burgers', amenity: 'restaurant' })).toBe('burger');
    expect(detectCategory({ name: 'Blue Bottle Roasters', amenity: 'cafe' })).toBe('coffee');
    expect(detectCategory({ name: 'Katsu Kitchen', cuisine: 'japanese' })).toBe('bento');
  });

  it('detects pubs and bars without misclassifying juice/salad/sushi bars', () => {
    expect(detectCategory({ name: 'The Crown Liquor Saloon', amenity: 'pub' })).toBe('bar');
    expect(detectCategory({ name: 'Boundary Taproom', amenity: 'bar' })).toBe('bar');
    expect(detectCategory({ name: 'Green Juice Bar', amenity: 'restaurant' })).toBe('restaurant');
    expect(detectCategory({ name: 'Fresh Salad Bar', amenity: 'restaurant' })).toBe('restaurant');
    expect(detectCategory({ name: 'Oma Sushi Bar', amenity: 'restaurant' })).toBe('sushi');
  });

  it('falls back to restaurant for unknown or generic POIs', () => {
    expect(detectCategory({ name: 'The Mystery Bistro', amenity: 'restaurant' })).toBe('restaurant');
    expect(detectCategory({ name: 'Local Kitchen', cuisine: 'modern_european' })).toBe('restaurant');
  });
});

describe('parseOpenStatus', () => {
  // Using lon = 0 so local solar offset is UTC+0 (deterministic)
  const utcLon = 0;

  it('handles 24/7 and explicit closed/off strings', () => {
    const now = new Date('2025-05-14T14:00:00Z'); // Wednesday 14:00 UTC
    expect(parseOpenStatus('24/7', utcLon, now)).toBe('open');
    expect(parseOpenStatus('Mo-Su 00:00-24:00', utcLon, now)).toBe('open');
    expect(parseOpenStatus('off', utcLon, now)).toBe('closed');
    expect(parseOpenStatus('closed', utcLon, now)).toBe('closed');
  });

  it('evaluates Mo-Su 09:00-17:00 inside and outside opening window', () => {
    const noon = new Date('2025-05-14T12:00:00Z');
    const evening = new Date('2025-05-14T18:30:00Z');
    expect(parseOpenStatus('Mo-Su 09:00-17:00', utcLon, noon)).toBe('open');
    expect(parseOpenStatus('Mo-Su 09:00-17:00', utcLon, evening)).toBe('closed');
  });

  it('evaluates overnight ranges like 18:00-02:00 across midnight', () => {
    const lateNight = new Date('2025-05-14T23:30:00Z');
    const afterMidnight = new Date('2025-05-15T01:15:00Z');
    const midday = new Date('2025-05-15T12:00:00Z');

    expect(parseOpenStatus('18:00-02:00', utcLon, lateNight)).toBe('open');
    expect(parseOpenStatus('18:00-02:00', utcLon, afterMidnight)).toBe('open');
    expect(parseOpenStatus('18:00-02:00', utcLon, midday)).toBe('closed');
  });

  it('handles day-prefixed overnight spillover from yesterday', () => {
    // Saturday 01:00 UTC should still be open from Friday 18:00-02:00
    const saturday1am = new Date('2025-05-17T01:00:00Z');
    expect(parseOpenStatus('Fr 18:00-02:00', utcLon, saturday1am)).toBe('open');
  });

  it('handles day-specific off rules', () => {
    const sundayNoon = new Date('2025-05-18T12:00:00Z');
    expect(parseOpenStatus('Mo-Sa 09:00-17:00; Su off', utcLon, sundayNoon)).toBe('closed');
  });

  it('returns unknown for missing, empty, or garbage/unparseable opening_hours', () => {
    const now = new Date('2025-05-14T12:00:00Z');
    expect(parseOpenStatus(undefined, utcLon, now)).toBe('unknown');
    expect(parseOpenStatus('   ', utcLon, now)).toBe('unknown');
    expect(parseOpenStatus('by appointment only', utcLon, now)).toBe('unknown');
    expect(parseOpenStatus('Mo-Xx 99:99-88:88', utcLon, now)).toBe('unknown');
  });
});

describe('assignQuests', () => {
  it('assigns cozy, quick, sweet, and late quests accurately', () => {
    expect(assignQuests('coffee', { amenity: 'cafe' })).toContain('cozy');
    expect(assignQuests('burger', { amenity: 'fast_food' })).toContain('quick');
    expect(assignQuests('icecream', { amenity: 'ice_cream' })).toContain('sweet');
    expect(assignQuests('bar', { amenity: 'pub' })).toEqual(expect.arrayContaining(['cozy', 'late']));
    expect(
      assignQuests('restaurant', {
        amenity: 'restaurant',
        opening_hours: 'Mo-Su 18:00-02:00',
        takeaway: 'yes',
      }),
    ).toEqual(expect.arrayContaining(['quick', 'late']));
  });
});

describe('normalizeElements', () => {
  const fixedNow = new Date('2025-05-14T12:00:00Z');

  it('filters out nameless POIs and elements missing coordinates', () => {
    const elements: OverpassElement[] = [
      { type: 'node', id: 1, lat: 54.597, lon: -5.93 },
      { type: 'node', id: 2, lat: 54.597, lon: -5.93, tags: { amenity: 'cafe' } },
      { type: 'node', id: 3, lat: 54.597, lon: -5.93, tags: { name: '   ', amenity: 'cafe' } },
      { type: 'node', id: 4, tags: { name: 'No Coords', amenity: 'cafe' } },
      {
        type: 'way',
        id: 5,
        center: { lat: 54.598, lon: -5.931 },
        tags: { name: 'Valid Way Cafe', amenity: 'cafe' },
      },
    ];

    const spots = normalizeElements(elements, 54.597, -5.93, fixedNow);
    expect(spots).toHaveLength(1);
    expect(spots[0].id).toBe('way-5');
    expect(spots[0].name).toBe('Valid Way Cafe');
  });

  it('deduplicates POIs at the same location and keeps the richer entry', () => {
    const sparse: OverpassElement = {
      type: 'node',
      id: 10,
      lat: 54.59731,
      lon: -5.93011,
      tags: { name: 'Established Coffee', amenity: 'cafe' },
    };

    const rich: OverpassElement = {
      type: 'way',
      id: 11,
      center: { lat: 54.59732, lon: -5.93012 },
      tags: {
        name: 'Established  Coffee',
        amenity: 'cafe',
        'addr:housenumber': '54',
        'addr:street': 'Hill Street',
        opening_hours: 'Mo-Su 08:00-17:00',
        website: 'https://established.coffee',
        phone: '+44 28 9000 0000',
        wifi: 'yes',
      },
    };

    // Rich second
    const res1 = normalizeElements([sparse, rich], 54.597, -5.93, fixedNow);
    expect(res1).toHaveLength(1);
    expect(res1[0].id).toBe('way-11');
    expect(res1[0].website).toBe('https://established.coffee');

    // Rich first (should not be overwritten by sparse)
    const res2 = normalizeElements([rich, sparse], 54.597, -5.93, fixedNow);
    expect(res2).toHaveLength(1);
    expect(res2[0].id).toBe('way-11');
  });

  it('properly URL-encodes special characters and UTF-8 names in Google & Apple Maps URLs', () => {
    const elements: OverpassElement[] = [
      {
        type: 'node',
        id: 21,
        lat: 54.597,
        lon: -5.93,
        tags: { name: "O'Neill's Pub & Grill", amenity: 'pub' },
      },
      {
        type: 'node',
        id: 22,
        lat: 54.598,
        lon: -5.931,
        tags: { name: 'Café <Test>', amenity: 'cafe' },
      },
      {
        type: 'node',
        id: 23,
        lat: 54.599,
        lon: -5.932,
        tags: { name: '一蘭 ラーメン', amenity: 'restaurant', cuisine: 'ramen' },
      },
    ];

    const spots = normalizeElements(elements, 54.597, -5.93, fixedNow);
    expect(spots).toHaveLength(3);

    for (const spot of spots) {
      const googleUrl = new URL(spot.googleMapsUrl);
      const appleUrl = new URL(spot.appleMapsUrl);

      expect(googleUrl.origin).toBe('https://www.google.com');
      expect(googleUrl.searchParams.get('query')).toBe(`${spot.name} ${spot.lat},${spot.lon}`);

      expect(appleUrl.origin).toBe('https://maps.apple.com');
      expect(appleUrl.searchParams.get('q')).toBe(spot.name);
      expect(appleUrl.searchParams.get('ll')).toBe(`${spot.lat},${spot.lon}`);
    }

    // Ensure raw unencoded &, <, > are never leaked into query strings
    const oneills = spots.find((s) => s.id === 'node-21')!;
    expect(oneills.googleMapsUrl).toContain('%26');
    expect(oneills.appleMapsUrl).toContain('%26');

    const cafe = spots.find((s) => s.id === 'node-22')!;
    expect(cafe.googleMapsUrl).not.toContain('<');
    expect(cafe.googleMapsUrl).not.toContain('>');
    expect(cafe.appleMapsUrl).toContain('%3CTest%3E');
  });
});
