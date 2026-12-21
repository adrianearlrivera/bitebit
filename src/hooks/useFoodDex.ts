import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FoodDexEntry, FoodSpot } from '../../shared/types';

const STORAGE_KEY = 'bitebit_food_dex_v1';

function readStorage(): FoodDexEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FoodDexEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as FoodDexEntry).spot?.id === 'string' &&
        typeof (item as FoodDexEntry).savedAt === 'string' &&
        typeof (item as FoodDexEntry).stamped === 'boolean',
    );
  } catch {
    return [];
  }
}

function writeStorage(entries: FoodDexEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or private mode errors gracefully
  }
}

export interface UseFoodDexReturn {
  entries: FoodDexEntry[];
  savedCount: number;
  stampedCount: number;
  isSaved: (spotId: string) => boolean;
  isStamped: (spotId: string) => boolean;
  getEntry: (spotId: string) => FoodDexEntry | undefined;
  toggleSave: (spot: FoodSpot) => boolean;
  toggleStamp: (spot: FoodSpot) => boolean;
  updateNote: (spotId: string, note: string) => void;
}

export function useFoodDex(): UseFoodDexReturn {
  const [entries, setEntries] = useState<FoodDexEntry[]>(() => readStorage());

  useEffect(() => {
    writeStorage(entries);
  }, [entries]);

  const entryMap = useMemo(() => {
    const map = new Map<string, FoodDexEntry>();
    for (const entry of entries) {
      map.set(entry.spot.id, entry);
    }
    return map;
  }, [entries]);

  const isSaved = useCallback((spotId: string) => entryMap.has(spotId), [entryMap]);

  const isStamped = useCallback(
    (spotId: string) => Boolean(entryMap.get(spotId)?.stamped),
    [entryMap],
  );

  const getEntry = useCallback(
    (spotId: string) => entryMap.get(spotId),
    [entryMap],
  );

  const toggleSave = useCallback(
    (spot: FoodSpot): boolean => {
      const currentlySaved = entryMap.has(spot.id);
      setEntries((prev) => {
        const exists = prev.some((e) => e.spot.id === spot.id);
        if (exists) {
          return prev.filter((e) => e.spot.id !== spot.id);
        }
        const next: FoodDexEntry = {
          spot,
          savedAt: new Date().toISOString(),
          stamped: false,
        };
        return [next, ...prev];
      });
      return !currentlySaved;
    },
    [entryMap],
  );

  const toggleStamp = useCallback(
    (spot: FoodSpot): boolean => {
      const currentlyStamped = Boolean(entryMap.get(spot.id)?.stamped);
      setEntries((prev) => {
        const idx = prev.findIndex((e) => e.spot.id === spot.id);
        const now = new Date().toISOString();
        if (idx === -1) {
          const next: FoodDexEntry = {
            spot,
            savedAt: now,
            stamped: true,
            stampedAt: now,
          };
          return [next, ...prev];
        }
        return prev.map((entry, i) => {
          if (i !== idx) return entry;
          const nextStamped = !entry.stamped;
          return {
            ...entry,
            spot,
            stamped: nextStamped,
            stampedAt: nextStamped ? now : undefined,
          };
        });
      });
      return !currentlyStamped;
    },
    [entryMap],
  );

  const updateNote = useCallback((spotId: string, note: string) => {
    setEntries((prev) =>
      prev.map((entry) =>
        entry.spot.id === spotId ? { ...entry, note: note.slice(0, 140) } : entry,
      ),
    );
  }, []);

  const savedCount = entries.length;
  const stampedCount = useMemo(
    () => entries.filter((entry) => entry.stamped).length,
    [entries],
  );

  return {
    entries,
    savedCount,
    stampedCount,
    isSaved,
    isStamped,
    getEntry,
    toggleSave,
    toggleStamp,
    updateNote,
  };
}
