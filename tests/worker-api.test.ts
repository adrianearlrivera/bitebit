import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  GeocodeResponse,
  PlacesResponse,
  ReverseGeocodeResponse,
} from '../shared/types';
import app from '../worker/index';

function jsonResponse(body: unknown, status = 200, statusText = 'OK'): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Worker API routes', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/health', () => {
    it('returns 200 with service metadata', async () => {
      const res = await app.request('/api/health');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, service: 'bitebit' });
    });
  });

  describe('GET /api/places', () => {
    it('returns 400 when lat or lon is missing', async () => {
      for (const path of [
        '/api/places',
        '/api/places?lat=54.5973',
        '/api/places?lon=-5.9301',
      ]) {
        const res = await app.request(path);
        expect(res.status, `Expected 400 for ${path}`).toBe(400);
        const body = (await res.json()) as { error: string };
        expect(body.error).toBeTruthy();
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('returns 400 for NaN, non-numeric, empty, or out-of-range coordinates', async () => {
      for (const path of [
        '/api/places?lat=&lon=',
        '/api/places?lat=NaN&lon=-5.93',
        '/api/places?lat=abc&lon=def',
        '/api/places?lat=91&lon=0',
        '/api/places?lat=-90.1&lon=0',
        '/api/places?lat=0&lon=-181',
        '/api/places?lat=0&lon=180.5',
      ]) {
        const res = await app.request(path);
        expect(res.status, `Expected 400 for ${path}`).toBe(400);
        const body = (await res.json()) as { error: string };
        expect(body.error).toBeTruthy();
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('snaps radius to allowed buckets (800, 2000, 5000) and defaults invalid/negative to 2000', async () => {
      const cases: Array<{ query: string; expected: number }> = [
        { query: 'radius=100', expected: 800 },
        { query: 'radius=1900', expected: 2000 },
        { query: 'radius=99999', expected: 5000 },
        { query: 'radius=-500', expected: 2000 },
        { query: 'radius=0', expected: 2000 },
        { query: 'radius=notanumber', expected: 2000 },
        { query: '', expected: 2000 },
      ];

      for (const { query, expected } of cases) {
        fetchSpy.mockResolvedValueOnce(jsonResponse({ elements: [] }));
        const suffix = query ? `&${query}` : '';
        const res = await app.request(`/api/places?lat=54.5973&lon=-5.9301${suffix}`);
        expect(res.status).toBe(200);
        const data = (await res.json()) as PlacesResponse;
        expect(data.radiusMeters, `Query "${query}" should snap to ${expected}`).toBe(expected);
      }
    });

    it('quantizes coordinates to 3 decimal places', async () => {
      fetchSpy.mockResolvedValueOnce(jsonResponse({ elements: [] }));

      const res = await app.request('/api/places?lat=54.597399&lon=-5.930144');
      expect(res.status).toBe(200);
      const data = (await res.json()) as PlacesResponse;
      expect(data.center).toEqual({ lat: 54.597, lon: -5.93 });
    });

    it('returns normalized spots and Cache-Control header for Belfast coordinates', async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({
          elements: [
            {
              type: 'node',
              id: 101,
              lat: 54.5975,
              lon: -5.9302,
              tags: {
                name: 'Established Coffee',
                amenity: 'cafe',
                cuisine: 'coffee_shop',
                'addr:housenumber': '54',
                'addr:street': 'Hill Street',
                'addr:city': 'Belfast',
                opening_hours: '24/7',
                wifi: 'yes',
              },
            },
            {
              type: 'way',
              id: 202,
              center: { lat: 54.599, lon: -5.928 },
              tags: {
                name: "Kelly's Cellars",
                amenity: 'pub',
                'addr:street': 'Bank Street',
                'addr:city': 'Belfast',
              },
            },
          ],
        }),
      );

      const res = await app.request('/api/places?lat=54.5973&lon=-5.9301&radius=2000');
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('public, max-age=300, s-maxage=1800');

      const data = (await res.json()) as PlacesResponse;
      expect(data.center).toEqual({ lat: 54.597, lon: -5.93 });
      expect(data.radiusMeters).toBe(2000);
      expect(data.source).toBe('overpass:private.coffee');
      expect(data.cachedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(data.spots).toHaveLength(2);
      expect(data.spots[0].name).toBe('Established Coffee');
      expect(data.spots[0].category).toBe('coffee');
      expect(data.spots[0].openStatus).toBe('open');
      expect(data.spots[1].name).toBe("Kelly's Cellars");
      expect(data.spots[1].category).toBe('bar');
    });

    it('returns 200 with empty spots array for ocean/Antarctica coordinates (not 502)', async () => {
      fetchSpy.mockResolvedValueOnce(jsonResponse({ elements: [] }));

      const res = await app.request('/api/places?lat=-80&lon=0');
      expect(res.status).toBe(200);
      const data = (await res.json()) as PlacesResponse;
      expect(data.spots).toEqual([]);
      expect(data.center).toEqual({ lat: -80, lon: 0 });
    });

    it('falls back to the next mirror when Overpass returns HTTP 200 with a timeout remark', async () => {
      fetchSpy
        .mockResolvedValueOnce(
          jsonResponse({
            elements: [],
            remark: 'runtime error: Query timed out in "query" at line 5 after 15 seconds.',
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({
            elements: [
              {
                type: 'node',
                id: 303,
                lat: 54.597,
                lon: -5.93,
                tags: { name: 'Ramen Belfast', amenity: 'restaurant', cuisine: 'ramen' },
              },
            ],
          }),
        );

      const res = await app.request('/api/places?lat=54.5973&lon=-5.9301');
      expect(res.status).toBe(200);
      expect(fetchSpy).toHaveBeenCalledTimes(2);

      const data = (await res.json()) as PlacesResponse;
      expect(data.source).toBe('overpass:overpass-api.de');
      expect(data.spots).toHaveLength(1);
      expect(data.spots[0].category).toBe('ramen');
    });

    it('falls back to Nominatim/Photon bounded POI directory when all Overpass mirrors are at capacity', async () => {
      fetchSpy.mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('nominatim.openstreetmap.org')) {
          return jsonResponse([
            {
              osm_type: 'node',
              osm_id: 9001,
              name: 'Mourne Seafood Bar',
              class: 'amenity',
              type: 'restaurant',
              lat: '54.5985',
              lon: '-5.9325',
              address: { road: 'Bank Street', city: 'Belfast' },
              extratags: { cuisine: 'seafood' },
            },
          ]);
        }
        if (url.includes('photon.komoot.io')) {
          return jsonResponse({
            features: [
              {
                geometry: { coordinates: [-5.931, 54.5975] },
                properties: {
                  osm_type: 'N',
                  osm_id: 9002,
                  osm_key: 'amenity',
                  osm_value: 'cafe',
                  name: 'Established Coffee',
                  street: 'Hill Street',
                  city: 'Belfast',
                },
              },
            ],
          });
        }
        return new Response('502 Gateway Timeout', { status: 502, statusText: 'Bad Gateway' });
      });

      const res = await app.request('/api/places?lat=54.5973&lon=-5.9301');
      expect(res.status).toBe(200);
      const data = (await res.json()) as PlacesResponse;
      expect(data.source).toBe('osm-directory:fallback');
      expect(data.spots.length).toBeGreaterThanOrEqual(2);
      expect(data.spots.map((s) => s.name)).toContain('Mourne Seafood Bar');
      expect(data.spots.map((s) => s.name)).toContain('Established Coffee');
    });

    it('returns 502 JSON error when all Overpass mirrors and directory fallbacks fail', async () => {
      fetchSpy.mockImplementation(async () => {
        return new Response('Too Many Requests', { status: 429, statusText: 'Too Many Requests' });
      });

      const res = await app.request('/api/places?lat=54.5973&lon=-5.9301');
      expect(res.status).toBe(502);

      const data = (await res.json()) as { error: string };
      expect(data.error).toContain('Unable to fetch nearby food spots');
    });
  });

  describe('GET /api/geocode', () => {
    it('returns 400 for missing, empty, too-short, or >120-char queries', async () => {
      const longQuery = 'a'.repeat(121);
      for (const path of [
        '/api/geocode',
        '/api/geocode?q=',
        '/api/geocode?q=%20%20',
        '/api/geocode?q=a',
        `/api/geocode?q=${longQuery}`,
      ]) {
        const res = await app.request(path);
        expect(res.status, `Expected 400 for ${path}`).toBe(400);
        const body = (await res.json()) as { error: string };
        expect(body.error).toBeTruthy();
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('returns Belfast result from Open-Meteo / Photon race with Cache-Control header', async () => {
      fetchSpy.mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('geocoding-api.open-meteo.com')) {
          return jsonResponse({
            results: [
              {
                name: 'Belfast',
                latitude: 54.5973,
                longitude: -5.9301,
                admin1: 'Northern Ireland',
                country: 'United Kingdom',
                feature_code: 'PPLA',
                population: 345000,
              },
            ],
          });
        }
        return jsonResponse({
          features: [
            {
              geometry: { coordinates: [-5.9301, 54.5973] },
              properties: {
                name: 'Belfast',
                state: 'Northern Ireland',
                country: 'United Kingdom',
              },
            },
          ],
        });
      });

      const res = await app.request('/api/geocode?q=belfast');
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');

      const data = (await res.json()) as GeocodeResponse;
      expect(data.results).toHaveLength(1);
      expect(data.results[0]).toEqual({
        label: 'Belfast, Northern Ireland, United Kingdom',
        shortName: 'Belfast',
        lat: 54.5973,
        lon: -5.9301,
        country: 'United Kingdom',
      });
    });

    it('falls back to Nominatim gracefully when Open-Meteo and Photon fail', async () => {
      fetchSpy.mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('nominatim.openstreetmap.org')) {
          return jsonResponse([
            {
              name: 'Belfast',
              lat: '54.597285',
              lon: '-5.93012',
              display_name: 'Belfast, County Antrim, Northern Ireland, United Kingdom',
              address: {
                city: 'Belfast',
                state: 'Northern Ireland',
                country: 'United Kingdom',
              },
            },
          ]);
        }
        return new Response('Service Unavailable', { status: 503 });
      });

      const res = await app.request('/api/geocode?q=belfast');
      expect(res.status).toBe(200);
      expect(fetchSpy).toHaveBeenCalledTimes(3);

      const data = (await res.json()) as GeocodeResponse;
      expect(data.results).toHaveLength(1);
      expect(data.results[0].shortName).toBe('Belfast');
      expect(data.results[0].lat).toBeCloseTo(54.597285, 5);
      expect(data.results[0].lon).toBeCloseTo(-5.93012, 5);
    });

    it('returns 502 when Open-Meteo, Photon, and Nominatim all fail', async () => {
      fetchSpy.mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('photon.komoot.io')) {
          throw new Error('Photon offline');
        }
        return new Response('Bad Gateway', { status: 502 });
      });

      const res = await app.request('/api/geocode?q=belfast');
      expect(res.status).toBe(502);
      const data = (await res.json()) as { error: string };
      expect(data.error).toContain('Unable to search locations');
    });
  });

  describe('GET /api/reverse', () => {
    it('returns 400 for invalid or missing coordinates', async () => {
      for (const path of [
        '/api/reverse',
        '/api/reverse?lat=95&lon=0',
        '/api/reverse?lat=abc&lon=-5.93',
      ]) {
        const res = await app.request(path);
        expect(res.status, `Expected 400 for ${path}`).toBe(400);
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('returns formatted neighborhood and city label when Nominatim succeeds', async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({
          address: {
            neighbourhood: 'Cathedral Quarter',
            city: 'Belfast',
            country: 'United Kingdom',
          },
        }),
      );

      const res = await app.request('/api/reverse?lat=54.5973&lon=-5.9301');
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');

      const data = (await res.json()) as ReverseGeocodeResponse;
      expect(data).toEqual({
        label: 'Cathedral Quarter, Belfast',
        lat: 54.5973,
        lon: -5.9301,
      });
    });

    it('falls back gracefully to formatted coordinate string when Nominatim fails', async () => {
      fetchSpy.mockRejectedValueOnce(new Error('Nominatim timeout'));

      const res = await app.request('/api/reverse?lat=54.5973&lon=-5.9301');
      expect(res.status).toBe(200);

      const data = (await res.json()) as ReverseGeocodeResponse;
      expect(data).toEqual({
        label: '54.597, -5.930',
        lat: 54.5973,
        lon: -5.9301,
      });
    });
  });

  describe('Unknown API routes', () => {
    it('returns 404 JSON for /api/does-not-exist', async () => {
      const res = await app.request('/api/does-not-exist');
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'API route not found.' });
    });
  });
});
