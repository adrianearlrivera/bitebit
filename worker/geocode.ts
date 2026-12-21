import type { GeocodeResult } from '../shared/types';

const USER_AGENT = 'BiteBit-FoodFinder/1.0 (+https://bitebit.workers.dev)';
const GEOCODE_TIMEOUT_MS = 6_000;
const REVERSE_TIMEOUT_MS = 5_000;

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

function joinUnique(parts: Array<string | undefined>): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const trimmed = part?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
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

async function searchWithPhoton(query: string): Promise<GeocodeResult[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(GEOCODE_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Photon HTTP ${response.status}`);
  }

  const data = (await response.json()) as PhotonResponse;
  const features = Array.isArray(data.features) ? data.features : [];
  const results: GeocodeResult[] = [];

  for (const feature of features) {
    const coords = feature.geometry?.coordinates;
    const props = feature.properties;
    if (!coords || coords.length < 2 || !props) continue;

    const [lon, lat] = coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const city = props.city ?? props.town ?? props.village ?? props.locality;
    const shortName =
      props.name?.trim() ||
      city?.trim() ||
      props.district?.trim() ||
      props.county?.trim() ||
      props.state?.trim() ||
      query;

    const label = joinUnique([props.name, city, props.state, props.country]) || shortName;

    results.push({
      label,
      shortName,
      lat,
      lon,
      ...(props.country ? { country: props.country } : {}),
    });
  }

  return deduplicateResults(results);
}

async function searchWithNominatim(query: string): Promise<GeocodeResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(GEOCODE_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Nominatim HTTP ${response.status}`);
  }

  const items = (await response.json()) as NominatimSearchItem[];
  if (!Array.isArray(items)) return [];

  const results: GeocodeResult[] = [];
  for (const item of items) {
    const lat = Number(item.lat);
    const lon = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const addr = item.address;
    const city = addr?.city ?? addr?.town ?? addr?.village ?? addr?.municipality;
    const shortName =
      item.name?.trim() ||
      addr?.neighbourhood?.trim() ||
      addr?.suburb?.trim() ||
      city?.trim() ||
      item.display_name?.split(',')[0]?.trim() ||
      query;

    const label =
      joinUnique([item.name, addr?.suburb, city, addr?.state, addr?.country]) ||
      item.display_name?.trim() ||
      shortName;

    results.push({
      label,
      shortName,
      lat,
      lon,
      ...(addr?.country ? { country: addr.country } : {}),
    });
  }

  return deduplicateResults(results);
}

export async function searchLocations(query: string): Promise<GeocodeResult[]> {
  try {
    return await searchWithPhoton(query);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'geocode_photon_failed',
        query,
        error: message,
      }),
    );
  }

  return await searchWithNominatim(query);
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  const fallback = `${lat.toFixed(3)}, ${lon.toFixed(3)}`;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&addressdetails=1&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`;
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: AbortSignal.timeout(REVERSE_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Nominatim reverse HTTP ${response.status}`);
    }

    const data = (await response.json()) as NominatimReverseResponse;
    const addr = data.address;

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

    if (data.name?.trim()) {
      return data.name.trim();
    }

    if (data.display_name?.trim()) {
      const parts = data.display_name
        .split(',')
        .map((p) => p.trim())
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
  }
}
