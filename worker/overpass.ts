import type { FoodSpot } from '../shared/types';
import { normalizeElements, type OverpassElement } from './normalize';

const USER_AGENT = 'BiteBit-FoodFinder/1.0 (+https://bitebit.workers.dev)';
const MIRROR_TIMEOUT_MS = 10_000;

interface OverpassMirror {
  name: string;
  url: string;
}

const OVERPASS_MIRRORS: readonly OverpassMirror[] = [
  { name: 'private.coffee', url: 'https://overpass.private.coffee/api/interpreter' },
  { name: 'overpass-api.de', url: 'https://overpass-api.de/api/interpreter' },
  { name: 'maps.mail.ru', url: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter' },
];

interface OverpassResponse {
  elements?: OverpassElement[];
  remark?: string;
}

function buildOverpassQuery(lat: number, lon: number, radiusMeters: number): string {
  return [
    '[out:json][timeout:15];',
    '(',
    `  nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|food_court|biergarten)$"](around:${radiusMeters},${lat},${lon});`,
    `  nwr["shop"~"^(bakery|pastry|coffee|tea|deli|confectionery)$"](around:${radiusMeters},${lat},${lon});`,
    ');',
    'out center tags 140;',
  ].join('\n');
}

export async function fetchNearbyPlaces(
  lat: number,
  lon: number,
  radiusMeters: number,
): Promise<{ spots: FoodSpot[]; source: string }> {
  const query = buildOverpassQuery(lat, lon, radiusMeters);
  const body = `data=${encodeURIComponent(query)}`;
  const errors: string[] = [];

  for (const mirror of OVERPASS_MIRRORS) {
    const startedAt = Date.now();
    try {
      const response = await fetch(mirror.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        body,
        signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
      });

      if (!response.ok) {
        const reason = `HTTP ${response.status} ${response.statusText}`;
        errors.push(`${mirror.name}: ${reason}`);
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'overpass_mirror_failed',
            mirror: mirror.name,
            status: response.status,
            reason,
            durationMs: Date.now() - startedAt,
            lat,
            lon,
            radiusMeters,
          }),
        );
        continue;
      }

      const data = (await response.json()) as OverpassResponse;

      if (data.remark) {
        const reason = `Overpass remark: ${data.remark}`;
        errors.push(`${mirror.name}: ${reason}`);
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'overpass_mirror_remark',
            mirror: mirror.name,
            remark: data.remark,
            durationMs: Date.now() - startedAt,
            lat,
            lon,
            radiusMeters,
          }),
        );
        continue;
      }

      if (!Array.isArray(data.elements)) {
        const reason = 'Missing elements array in Overpass response';
        errors.push(`${mirror.name}: ${reason}`);
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'overpass_mirror_invalid_payload',
            mirror: mirror.name,
            reason,
            durationMs: Date.now() - startedAt,
            lat,
            lon,
            radiusMeters,
          }),
        );
        continue;
      }

      const spots = normalizeElements(data.elements, lat, lon);
      return {
        spots,
        source: `overpass:${mirror.name}`,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${mirror.name}: ${message}`);
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'overpass_mirror_exception',
          mirror: mirror.name,
          error: message,
          durationMs: Date.now() - startedAt,
          lat,
          lon,
          radiusMeters,
        }),
      );
    }
  }

  throw new Error(`All Overpass mirrors failed: ${errors.join(' | ')}`);
}
