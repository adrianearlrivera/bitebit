import type { GeocodeResult } from '../shared/types';

const USER_AGENT = 'BiteBit-FoodFinder/1.0 (+https://bitebit.workers.dev)';
const PRIMARY_GEOCODE_TIMEOUT_MS = 3_500;
const NOMINATIM_TIMEOUT_MS = 5_000;
const REVERSE_TIMEOUT_MS = 5_000;
const MAX_RESULTS = 6;

interface OpenMeteoItem {
  id?: number;
  name?: string;
  latitude?: number;
  longitude?: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  feature_code?: string;
  population?: number;
}

interface OpenMeteoResponse {
  results?: OpenMeteoItem[];
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    name?: string;
    city?: string;
    town?: string;
    village?: string;
    locality?: string;
    district?: string;
    county?: string;
    state?: string;
    country?: string;
    type?: string;
    osm_value?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface NominatimSearchItem {
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  addresstype?: string;
  importance?: number;
  address?: {
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

interface NominatimReverseResponse {
  name?: string;
  display_name?: string;
  address?: {
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    village?: string;
    town?: string;
    city?: string;
    municipality?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

interface RankedGeocodeResult {
  result: GeocodeResult;
  priority: number;
}

class NoResultsError extends Error {
  constructor(provider: string) {
    super(`${provider} returned 0 results`);
    this.name = 'NoResultsError';
  }
}

function sanitizeText(value: string | undefined): string {
  if (!value) return '';
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeQuery(query: string): string {
  return sanitizeText(query);
}

function normalizeForCompare(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isValidCoord(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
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

async function parseJsonSafely<T>(response: Response, provider: string): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(`${provider} returned non-JSON response`);
  }
}

function joinUnique(parts: Array<string | undefined>): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const cleaned = sanitizeText(part);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out.join(', ');
}

function deduplicateResults(results: GeocodeResult[]): GeocodeResult[] {
  const seen = new Set<string>();
  const out: GeocodeResult[] = [];
  for (const r of results) {
    const key = `${r.label.toLowerCase()}:${r.lat.toFixed(3)}:${r.lon.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(r);
    }
  }
  return out;
}

function nameMatchBonus(shortName: string, query: string): number {
  const primaryToken = normalizeForCompare(query.split(',')[0] ?? query);
  const candidate = normalizeForCompare(shortName);
  if (!primaryToken || !candidate) return 0;
  if (candidate === primaryToken) return 40;
  if (candidate.startsWith(primaryToken)) return 20;
  return 0;
}

function rankAndFinalize(ranked: RankedGeocodeResult[]): GeocodeResult[] {
  ranked.sort((a, b) => b.priority - a.priority);
  return deduplicateResults(ranked.map((entry) => entry.result)).slice(0, MAX_RESULTS);
}

function openMeteoPlaceScore(featureCode: string | undefined, population: number | undefined): number {
  const code = (featureCode ?? '').toUpperCase();
  let score = 15;
  if (code === 'PPLC') {
    score = 60;
  } else if (code.startsWith('PPLA')) {
    score = 55;
  } else if (code === 'PPL' || code === 'PPLG' || code === 'PPLS') {
    score = 45;
  } else if (code.startsWith('ADM') || code.startsWith('PCL')) {
    score = 30;
  }

  if (typeof population === 'number' && Number.isFinite(population) && population > 0) {
    score += Math.min(25, Math.log10(population) * 4);
  }
  return score;
}

function osmPlaceScore(typeValue: string | undefined): number {
  const t = (typeValue ?? '').toLowerCase();
  if (t === 'city' || t === 'town' || t === 'municipality' || t === 'borough') return 55;
  if (
    t === 'village' ||
    t === 'suburb' ||
    t === 'neighbourhood' ||
    t === 'district' ||
    t === 'locality' ||
    t === 'quarter'
  ) {
    return 35;
  }
  if (t === 'administrative' || t === 'county' || t === 'state' || t === 'region' || t === 'country') {
    return 28;
  }
  if (
    t === 'street' ||
    t === 'house' ||
    t === 'highway' ||
    t === 'road' ||
    t === 'residential' ||
    t === 'footway'
  ) {
    return 0;
  }
  return 15;
}

async function searchWithOpenMeteo(query: string, signal: AbortSignal): Promise<GeocodeResult[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=${MAX_RESULTS}&language=en&format=json`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }

  const data = await parseJsonSafely<OpenMeteoResponse>(response, 'Open-Meteo');
  const items = Array.isArray(data?.results) ? data.results : [];
  const ranked: RankedGeocodeResult[] = [];

  for (const item of items) {
    const lat = item.latitude;
    const lon = item.longitude;
    if (typeof lat !== 'number' || typeof lon !== 'number' || !isValidCoord(lat, lon)) continue;

    const name = sanitizeText(item.name);
    const admin1 = sanitizeText(item.admin1);
    const country = sanitizeText(item.country);
    const shortName = name || admin1 || query;
    const label = joinUnique([name, admin1, country]) || shortName;

    const priority =
      openMeteoPlaceScore(item.feature_code, item.population) + nameMatchBonus(shortName, query);

    ranked.push({
      result: {
        label,
        shortName,
        lat,
        lon,
        ...(country ? { country } : {}),
      },
      priority,
    });
  }

  return rankAndFinalize(ranked);
}

async function searchWithPhoton(query: string, signal: AbortSignal): Promise<GeocodeResult[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=${MAX_RESULTS}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Photon HTTP ${response.status}`);
  }

  const data = await parseJsonSafely<PhotonResponse>(response, 'Photon');
  const features = Array.isArray(data?.features) ? data.features : [];
  const ranked: RankedGeocodeResult[] = [];

  for (const feature of features) {
    const coords = feature.geometry?.coordinates;
    const props = feature.properties;
    if (!coords || coords.length < 2 || !props) continue;

    const [lon, lat] = coords;
    if (typeof lat !== 'number' || typeof lon !== 'number' || !isValidCoord(lat, lon)) continue;

    const name = sanitizeText(props.name);
    const city = sanitizeText(props.city ?? props.town ?? props.village ?? props.locality);
    const state = sanitizeText(props.state);
    const country = sanitizeText(props.country);

    const shortName =
      name ||
      city ||
      sanitizeText(props.district) ||
      sanitizeText(props.county) ||
      state ||
      query;

    const label = joinUnique([name, city, state, country]) || shortName;
    const priority =
      osmPlaceScore(props.type ?? props.osm_value) + nameMatchBonus(shortName, query);

    ranked.push({
      result: {
        label,
        shortName,
        lat,
        lon,
        ...(country ? { country } : {}),
      },
      priority,
    });
  }

  return rankAndFinalize(ranked);
}

async function searchWithNominatim(query: string): Promise<GeocodeResult[]> {
  const { controller, cleanup } = createTimeoutController(NOMINATIM_TIMEOUT_MS);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=${MAX_RESULTS}&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`);
    }

    const items = await parseJsonSafely<NominatimSearchItem[]>(response, 'Nominatim');
    if (!Array.isArray(items)) return [];

    const ranked: RankedGeocodeResult[] = [];
    for (const item of items) {
      const lat = Number(item.lat);
      const lon = Number(item.lon);
      if (!isValidCoord(lat, lon)) continue;

      const addr = item.address;
      const city = sanitizeText(addr?.city ?? addr?.town ?? addr?.village ?? addr?.municipality);
      const name = sanitizeText(item.name);
      const suburb = sanitizeText(addr?.suburb);
      const state = sanitizeText(addr?.state);
      const country = sanitizeText(addr?.country);
      const displayName = sanitizeText(item.display_name);

      const shortName =
        name ||
        sanitizeText(addr?.neighbourhood) ||
        suburb ||
        city ||
        sanitizeText(displayName.split(',')[0]) ||
        query;

      const label =
        joinUnique([name, suburb, city, state, country]) || displayName || shortName;

      const importanceBonus =
        typeof item.importance === 'number' && Number.isFinite(item.importance)
          ? Math.min(20, Math.max(0, item.importance * 20))
          : 0;

      const priority =
        osmPlaceScore(item.addresstype ?? item.type) +
        importanceBonus +
        nameMatchBonus(shortName, query);

      ranked.push({
        result: {
          label,
          shortName,
          lat,
          lon,
          ...(country ? { country } : {}),
        },
        priority,
      });
    }

    return rankAndFinalize(ranked);
  } finally {
    cleanup();
  }
}

export async function searchLocations(query: string): Promise<GeocodeResult[]> {
  const cleanedQuery = normalizeQuery(query);
  if (!cleanedQuery) {
    return [];
  }

  const openMeteoCtrl = createTimeoutController(PRIMARY_GEOCODE_TIMEOUT_MS);
  const photonCtrl = createTimeoutController(PRIMARY_GEOCODE_TIMEOUT_MS);
  let settledByWinner = false;

  const providers: Array<{
    name: string;
    event: string;
    ctrl: { controller: AbortController; cleanup: () => void };
    sibling: { controller: AbortController; cleanup: () => void };
    run: (signal: AbortSignal) => Promise<GeocodeResult[]>;
  }> = [
    {
      name: 'open-meteo',
      event: 'geocode_open_meteo_failed',
      ctrl: openMeteoCtrl,
      sibling: photonCtrl,
      run: (signal) => searchWithOpenMeteo(cleanedQuery, signal),
    },
    {
      name: 'photon',
      event: 'geocode_photon_failed',
      ctrl: photonCtrl,
      sibling: openMeteoCtrl,
      run: (signal) => searchWithPhoton(cleanedQuery, signal),
    },
  ];

  try {
    return await Promise.any(
      providers.map((provider) =>
        provider
          .run(provider.ctrl.controller.signal)
          .then((results) => {
            provider.ctrl.cleanup();
            if (results.length === 0) {
              throw new NoResultsError(provider.name);
            }
            settledByWinner = true;
            provider.sibling.controller.abort(
              new DOMException('Cancelled because another geocoder succeeded', 'AbortError'),
            );
            provider.sibling.cleanup();
            return results;
          })
          .catch((err: unknown) => {
            provider.ctrl.cleanup();
            if (!(err instanceof NoResultsError) && !settledByWinner) {
              const message = err instanceof Error ? err.message : String(err);
              console.error(
                JSON.stringify({
                  level: 'error',
                  event: provider.event,
                  query: cleanedQuery,
                  error: message,
                }),
              );
            }
            throw err;
          }),
      ),
    );
  } catch {
    openMeteoCtrl.cleanup();
    photonCtrl.cleanup();
  }

  try {
    return await searchWithNominatim(cleanedQuery);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'geocode_nominatim_failed',
        query: cleanedQuery,
        error: message,
      }),
    );
    throw err;
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  const fallback = `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
  const { controller, cleanup } = createTimeoutController(REVERSE_TIMEOUT_MS);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&addressdetails=1&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`;
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Nominatim reverse HTTP ${response.status}`);
    }

    const data = await parseJsonSafely<NominatimReverseResponse>(response, 'Nominatim reverse');
    const addr = data?.address;

    if (addr) {
      const neighborhood =
        addr.neighbourhood ??
        addr.suburb ??
        addr.quarter ??
        addr.city_district ??
        addr.village ??
        addr.town;
      const city = addr.city ?? addr.town ?? addr.municipality ?? addr.county ?? addr.state;
      const label = joinUnique([neighborhood, city]);
      if (label) return label;
    }

    const name = sanitizeText(data?.name);
    if (name) {
      return name;
    }

    const displayName = sanitizeText(data?.display_name);
    if (displayName) {
      const parts = displayName
        .split(',')
        .map((p) => sanitizeText(p))
        .filter(Boolean)
        .slice(0, 2);
      if (parts.length > 0) return parts.join(', ');
    }

    return fallback;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'reverse_geocode_failed',
        lat,
        lon,
        error: message,
      }),
    );
    return fallback;
  } finally {
    cleanup();
  }
}
