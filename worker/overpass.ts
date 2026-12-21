import type { FoodSpot } from '../shared/types';
import { normalizeElements, type OverpassElement } from './normalize';

const USER_AGENT = 'BiteBit-FoodFinder/1.0 (+https://bitebit.workers.dev)';
const MIRROR_TIMEOUT_MS = 5_500;
const FALLBACK_POI_TIMEOUT_MS = 5_000;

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

interface MirrorResult {
  spots: FoodSpot[];
  source: string;
}

function createTimeoutController(timeoutMs: number): {
  controller: AbortController;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException(`Request timed out after ${timeoutMs}ms`, 'TimeoutError'));
  }, timeoutMs);
  return {
    controller,
    cleanup: () => clearTimeout(timer),
  };
}

function buildBoundingBox(
  lat: number,
  lon: number,
  radiusMeters: number,
): { south: string; west: string; north: string; east: string } {
  const latDelta = radiusMeters / 111_320;
  const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  const lonDelta = radiusMeters / (111_320 * cosLat);

  const south = Math.max(-90, lat - latDelta);
  const north = Math.min(90, lat + latDelta);
  const west = Math.max(-180, lon - lonDelta);
  const east = Math.min(180, lon + lonDelta);

  return {
    south: south.toFixed(5),
    west: west.toFixed(5),
    north: north.toFixed(5),
    east: east.toFixed(5),
  };
}

function buildOverpassQuery(lat: number, lon: number, radiusMeters: number): string {
  const { south, west, north, east } = buildBoundingBox(lat, lon, radiusMeters);
  return [
    `[out:json][timeout:12][bbox:${south},${west},${north},${east}];`,
    '(',
    '  nw["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|food_court|biergarten)$"];',
    '  nw["shop"~"^(bakery|pastry|coffee|tea|deli|confectionery)$"];',
    ');',
    'out center tags 140;',
  ].join('\n');
}

async function queryMirror(
  mirror: OverpassMirror,
  body: string,
  lat: number,
  lon: number,
  radiusMeters: number,
  signal: AbortSignal,
  isCancelledByWinner: () => boolean,
): Promise<MirrorResult> {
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
      signal,
    });

    if (!response.ok) {
      const reason = `HTTP ${response.status} ${response.statusText}`;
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
      throw new Error(reason);
    }

    let data: OverpassResponse;
    try {
      data = (await response.json()) as OverpassResponse;
    } catch {
      const reason = 'Overpass mirror returned non-JSON response';
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'overpass_mirror_invalid_json',
          mirror: mirror.name,
          reason,
          durationMs: Date.now() - startedAt,
          lat,
          lon,
          radiusMeters,
        }),
      );
      throw new Error(reason);
    }

    if (data?.remark) {
      const reason = `Overpass remark: ${data.remark}`;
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
      throw new Error(reason);
    }

    if (!Array.isArray(data?.elements)) {
      const reason = 'Missing elements array in Overpass response';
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
      throw new Error(reason);
    }

    // Valid empty array (e.g. ocean/remote area) is a valid empty result, not an error
    const maxKm = radiusMeters / 1000 + 0.05;
    const spots = normalizeElements(data.elements, lat, lon).filter(
      (spot) => spot.distanceKm <= maxKm,
    );
    return {
      spots,
      source: `overpass:${mirror.name}`,
    };
  } catch (err) {
    if (!isCancelledByWinner()) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        !message.startsWith('HTTP ') &&
        !message.startsWith('Overpass ') &&
        !message.startsWith('Missing elements')
      ) {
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
    throw err;
  }
}

interface NominatimPoiItem {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  class?: string;
  type?: string;
  address?: {
    house_number?: string;
    road?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    postcode?: string;
  };
  extratags?: Record<string, string>;
}

interface PhotonPoiFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    town?: string;
    district?: string;
    postcode?: string;
  };
}

function nominatimToOverpassElement(item: NominatimPoiItem): OverpassElement | null {
  const lat = Number(item.lat);
  const lon = Number(item.lon);
  const name = item.name?.trim();
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const tags: Record<string, string> = {
    ...(item.extratags ?? {}),
    name,
  };
  if (item.class === 'shop' && item.type && !tags.shop) {
    tags.shop = item.type;
  } else if (item.type && !tags.amenity) {
    tags.amenity = item.type;
  }
  if (item.address?.house_number && !tags['addr:housenumber']) {
    tags['addr:housenumber'] = item.address.house_number;
  }
  if (item.address?.road && !tags['addr:street']) {
    tags['addr:street'] = item.address.road;
  }
  const city = item.address?.city ?? item.address?.town ?? item.address?.village ?? item.address?.suburb;
  if (city && !tags['addr:city']) {
    tags['addr:city'] = city;
  }
  if (item.address?.postcode && !tags['addr:postcode']) {
    tags['addr:postcode'] = item.address.postcode;
  }

  return {
    type: item.osm_type === 'way' ? 'way' : 'node',
    id: item.osm_id ?? Math.abs(Math.round(lat * 1e5) ^ Math.round(lon * 1e5)),
    lat,
    lon,
    tags,
  };
}

function photonToOverpassElement(feature: PhotonPoiFeature): OverpassElement | null {
  const coords = feature.geometry?.coordinates;
  const props = feature.properties;
  if (!coords || coords.length < 2 || !props?.name?.trim()) return null;
  const [lon, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const allowedValues = new Set([
    'restaurant',
    'cafe',
    'fast_food',
    'bar',
    'pub',
    'ice_cream',
    'food_court',
    'bakery',
    'pastry',
    'coffee',
    'tea',
    'deli',
    'confectionery',
  ]);
  if (props.osm_value && !allowedValues.has(props.osm_value)) return null;

  const tags: Record<string, string> = {
    name: props.name.trim(),
  };
  if (props.osm_key === 'shop' && props.osm_value) {
    tags.shop = props.osm_value;
  } else {
    tags.amenity = props.osm_value || 'restaurant';
  }
  if (props.housenumber) tags['addr:housenumber'] = props.housenumber;
  if (props.street) tags['addr:street'] = props.street;
  const city = props.city ?? props.town ?? props.district;
  if (city) tags['addr:city'] = city;
  if (props.postcode) tags['addr:postcode'] = props.postcode;

  return {
    type: props.osm_type === 'W' ? 'way' : 'node',
    id: props.osm_id ?? Math.abs(Math.round(lat * 1e5) ^ Math.round(lon * 1e5)),
    lat,
    lon,
    tags,
  };
}

async function fetchFallbackDirectoryPois(
  lat: number,
  lon: number,
  radiusMeters: number,
): Promise<MirrorResult | null> {
  const { south, west, north, east } = buildBoundingBox(lat, lon, radiusMeters);
  const viewbox = `${west},${north},${east},${south}`;
  const photonBbox = `${west},${south},${east},${north}`;

  const requests: Array<Promise<OverpassElement[]>> = [
    // Nominatim bounded restaurant search (returns extratags: cuisine, website, opening_hours)
    (async () => {
      const { controller, cleanup } = createTimeoutController(FALLBACK_POI_TIMEOUT_MS);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&extratags=1&q=restaurant&bounded=1&viewbox=${viewbox}&limit=30`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
          signal: controller.signal,
        });
        if (!res.ok) return [];
        const items = (await res.json()) as NominatimPoiItem[];
        if (!Array.isArray(items)) return [];
        return items
          .map(nominatimToOverpassElement)
          .filter((el): el is OverpassElement => el !== null);
      } catch {
        return [];
      } finally {
        cleanup();
      }
    })(),
    // Photon bounded searches for cafes, bakeries, pubs/bars, fast food
    ...['cafe', 'bakery', 'pub', 'pizza'].map(async (term) => {
      const { controller, cleanup } = createTimeoutController(FALLBACK_POI_TIMEOUT_MS);
      try {
        const url = `https://photon.komoot.io/api/?q=${term}&lat=${lat}&lon=${lon}&bbox=${photonBbox}&limit=15`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
          signal: controller.signal,
        });
        if (!res.ok) return [];
        const data = (await res.json()) as { features?: PhotonPoiFeature[] };
        if (!Array.isArray(data.features)) return [];
        return data.features
          .map(photonToOverpassElement)
          .filter((el): el is OverpassElement => el !== null);
      } catch {
        return [];
      } finally {
        cleanup();
      }
    }),
  ];

  const batches = await Promise.all(requests);
  const elements = batches.flat();
  if (elements.length === 0) return null;

  const maxKm = radiusMeters / 1000 + 0.1;
  const spots = normalizeElements(elements, lat, lon).filter((spot) => spot.distanceKm <= maxKm);
  if (spots.length === 0) return null;

  return {
    spots,
    source: 'osm-directory:fallback',
  };
}

export async function fetchNearbyPlaces(
  lat: number,
  lon: number,
  radiusMeters: number,
): Promise<{ spots: FoodSpot[]; source: string }> {
  const query = buildOverpassQuery(lat, lon, radiusMeters);
  const body = `data=${encodeURIComponent(query)}`;
  const errors: string[] = [];

  const primaryMirrors = OVERPASS_MIRRORS.slice(0, 2);
  const fallbackMirrors = OVERPASS_MIRRORS.slice(2);

  // Parallel hedged race across the first 2 mirrors
  const controllers = primaryMirrors.map(() => createTimeoutController(MIRROR_TIMEOUT_MS));
  let winnerFound = false;

  try {
    return await Promise.any(
      primaryMirrors.map((mirror, idx) =>
        queryMirror(
          mirror,
          body,
          lat,
          lon,
          radiusMeters,
          controllers[idx].controller.signal,
          () => winnerFound,
        )
          .then((result) => {
            winnerFound = true;
            controllers.forEach((ctrl, i) => {
              if (i !== idx) {
                ctrl.controller.abort(
                  new DOMException('Cancelled because another mirror succeeded', 'AbortError'),
                );
              }
              ctrl.cleanup();
            });
            return result;
          })
          .catch((err: unknown) => {
            controllers[idx].cleanup();
            if (!winnerFound) {
              const message = err instanceof Error ? err.message : String(err);
              errors.push(`${mirror.name}: ${message}`);
            }
            throw err;
          }),
      ),
    );
  } catch {
    for (const ctrl of controllers) {
      ctrl.cleanup();
    }
  }

  // Fallback Overpass mirror(s) if both primary mirrors failed
  for (const mirror of fallbackMirrors) {
    const { controller, cleanup } = createTimeoutController(MIRROR_TIMEOUT_MS);
    try {
      return await queryMirror(
        mirror,
        body,
        lat,
        lon,
        radiusMeters,
        controller.signal,
        () => false,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${mirror.name}: ${message}`);
    } finally {
      cleanup();
    }
  }

  // Resilient OSM directory fallback (Nominatim + Photon bounded POIs) when Overpass is at capacity
  const directoryFallback = await fetchFallbackDirectoryPois(lat, lon, radiusMeters);
  if (directoryFallback) {
    return directoryFallback;
  }

  throw new Error(`All Overpass mirrors failed: ${errors.join(' | ')}`);
}
