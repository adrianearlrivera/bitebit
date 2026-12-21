import { Hono } from 'hono';
import type {
  GeocodeResponse,
  PlacesResponse,
  ReverseGeocodeResponse,
} from '../shared/types';
import { reverseGeocode, searchLocations } from './geocode';
import { sanitizeText } from './normalize';
import { fetchNearbyPlaces } from './overpass';

interface Env {
  ASSETS?: {
    fetch(request: Request): Promise<Response>;
  };
}

const ALLOWED_RADII = [800, 2000, 5000] as const;
const DEFAULT_RADIUS = 2000;

export function parseLatLon(
  latParam: string | undefined,
  lonParam: string | undefined,
): { lat: number; lon: number } | null {
  if (latParam === undefined || lonParam === undefined) return null;
  const trimmedLat = latParam.trim();
  const trimmedLon = lonParam.trim();
  if (trimmedLat === '' || trimmedLon === '') return null;
  const lat = Number(trimmedLat);
  const lon = Number(trimmedLon);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }
  return { lat, lon };
}

function quantizeCoord(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function snapRadius(radiusParam: string | undefined): number {
  if (!radiusParam) return DEFAULT_RADIUS;
  const parsed = Number(radiusParam);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_RADIUS;

  let closest: number = ALLOWED_RADII[0];
  let minDiff = Math.abs(parsed - closest);
  for (const candidate of ALLOWED_RADII) {
    const diff = Math.abs(parsed - candidate);
    if (diff < minDiff) {
      minDiff = diff;
      closest = candidate;
    }
  }
  return closest;
}

export const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => {
  return c.json({ ok: true, service: 'bitebit' });
});

app.get('/api/places', async (c) => {
  const coords = parseLatLon(c.req.query('lat'), c.req.query('lon'));
  if (!coords) {
    return c.json(
      { error: 'Valid numeric "lat" (-90..90) and "lon" (-180..180) query parameters are required.' },
      400,
    );
  }

  const lat = quantizeCoord(coords.lat);
  const lon = quantizeCoord(coords.lon);
  const radiusMeters = snapRadius(c.req.query('radius'));

  try {
    const { spots, source } = await fetchNearbyPlaces(lat, lon, radiusMeters);
    const payload: PlacesResponse = {
      spots,
      center: { lat, lon },
      radiusMeters,
      cachedAt: new Date().toISOString(),
      source,
    };

    c.header('Cache-Control', 'public, max-age=300, s-maxage=1800');
    return c.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'api_places_failed',
        lat,
        lon,
        radiusMeters,
        error: message,
      }),
    );
    return c.json({ error: 'Unable to fetch nearby food spots right now. Please try again.' }, 502);
  }
});

app.get('/api/geocode', async (c) => {
  const q = sanitizeText(c.req.query('q'));
  if (q.length < 2) {
    return c.json({ error: 'Query parameter "q" must be at least 2 characters.' }, 400);
  }
  if (q.length > 120) {
    return c.json({ error: 'Query parameter "q" is too long.' }, 400);
  }

  try {
    const results = await searchLocations(q);
    const payload: GeocodeResponse = { results };
    c.header('Cache-Control', 'public, max-age=3600');
    return c.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'api_geocode_failed',
        query: q,
        error: message,
      }),
    );
    return c.json({ error: 'Unable to search locations right now. Please try again.' }, 502);
  }
});

app.get('/api/reverse', async (c) => {
  const coords = parseLatLon(c.req.query('lat'), c.req.query('lon'));
  if (!coords) {
    return c.json(
      { error: 'Valid numeric "lat" (-90..90) and "lon" (-180..180) query parameters are required.' },
      400,
    );
  }

  const label = await reverseGeocode(coords.lat, coords.lon);
  const payload: ReverseGeocodeResponse = {
    label,
    lat: coords.lat,
    lon: coords.lon,
  };

  c.header('Cache-Control', 'public, max-age=3600');
  return c.json(payload);
});

app.all('/api/*', (c) => {
  return c.json({ error: 'API route not found.' }, 404);
});

app.all('*', async (c) => {
  if (c.env?.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.json({ error: 'Not found.' }, 404);
});

app.onError((err, c) => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'unhandled_worker_error',
      path: c.req.path,
      method: c.req.method,
      error: err instanceof Error ? err.message : String(err),
    }),
  );
  return c.json({ error: 'Internal server error.' }, 500);
});

export default app;
