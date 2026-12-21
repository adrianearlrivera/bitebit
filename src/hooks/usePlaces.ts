import { useCallback, useEffect, useRef, useState } from 'react';
import type { FoodSpot, PlacesResponse } from '../../shared/types';

const sessionCache = new Map<string, PlacesResponse>();

function makeCacheKey(lat: number, lon: number, radiusMeters: number): string {
  return `${lat.toFixed(3)}:${lon.toFixed(3)}:${Math.round(radiusMeters)}`;
}

export interface UsePlacesReturn {
  spots: FoodSpot[];
  loading: boolean;
  error: string | null;
  source: string;
  refetch: () => void;
}

export function usePlaces(
  lat: number,
  lon: number,
  radiusMeters: number,
): UsePlacesReturn {
  const [spots, setSpots] = useState<FoodSpot[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<string>('');
  const [reloadToken, setReloadToken] = useState<number>(0);
  const bypassCacheRef = useRef<boolean>(false);

  const refetch = useCallback(() => {
    bypassCacheRef.current = true;
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    const key = makeCacheKey(lat, lon, radiusMeters);
    const shouldBypass = bypassCacheRef.current;
    bypassCacheRef.current = false;

    if (!shouldBypass) {
      const cached = sessionCache.get(key);
      if (cached) {
        setSpots(cached.spots);
        setSource(cached.source);
        setError(null);
        setLoading(false);
        return;
      }
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      lat: lat.toFixed(5),
      lon: lon.toFixed(5),
      radius: String(Math.round(radiusMeters)),
    });

    fetch(`/api/places?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          let message = `Could not scout nearby eats (${res.status})`;
          try {
            const body = (await res.json()) as { error?: string };
            if (body?.error) message = body.error;
          } catch {
            // Keep default message
          }
          throw new Error(message);
        }
        return (await res.json()) as PlacesResponse;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        sessionCache.set(key, data);
        setSpots(data.spots);
        setSource(data.source);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to reach the food radar right now.';
        setError(message);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [lat, lon, radiusMeters, reloadToken]);

  return { spots, loading, error, source, refetch };
}
