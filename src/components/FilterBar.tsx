import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type {
  FoodCategory,
  GeocodeResponse,
  GeocodeResult,
  QuestId,
  ReverseGeocodeResponse,
} from '../../shared/types';
import { CATEGORY_META } from '../sprites/pixelSprites';
import { playSfx } from '../utils/sfx';
import { FoodSprite } from './FoodSprite';

export type SortMode = 'nearest' | 'saved';
export type MobileViewMode = 'list' | 'map';

export interface PresetCity {
  label: string;
  shortName: string;
  lat: number;
  lon: number;
}

export const PRESET_CITIES: PresetCity[] = [
  { label: 'Soho, London', shortName: 'Soho London', lat: 51.5136, lon: -0.1365 },
  { label: 'Belfast, Northern Ireland', shortName: 'Belfast', lat: 54.5973, lon: -5.9301 },
  { label: 'Shibuya, Tokyo', shortName: 'Shibuya Tokyo', lat: 35.6595, lon: 139.7004 },
  { label: 'East Village, NYC', shortName: 'East Village NYC', lat: 40.7265, lon: -73.9815 },
  { label: 'Mission, San Francisco', shortName: 'Mission SF', lat: 37.7599, lon: -122.4148 },
];

export const RADIUS_OPTIONS: ReadonlyArray<{ meters: number; label: string }> = [
  { meters: 800, label: '0.8km Walk' },
  { meters: 2000, label: '2km Bike' },
  { meters: 5000, label: '5km Drive' },
];

const ALL_CATEGORIES: FoodCategory[] = [
  'ramen',
  'pizza',
  'burger',
  'coffee',
  'bakery',
  'taco',
  'sushi',
  'boba',
  'icecream',
  'bento',
  'bar',
  'restaurant',
];

const QUEST_OPTIONS: ReadonlyArray<{
  id: QuestId;
  label: string;
  sprite: FoodCategory;
}> = [
  { id: 'cozy', label: 'Cozy Coffee', sprite: 'coffee' },
  { id: 'quick', label: 'Quick Lunch', sprite: 'bento' },
  { id: 'sweet', label: 'Sweet Treat', sprite: 'icecream' },
  { id: 'late', label: 'Late Night', sprite: 'ramen' },
];

interface FilterBarProps {
  locationLabel: string;
  radiusMeters: number;
  keyword: string;
  selectedCategory: FoodCategory | 'all';
  activeQuest: QuestId | null;
  openNowOnly: boolean;
  sortMode: SortMode;
  mobileView: MobileViewMode;
  categoryCounts: Record<FoodCategory, number>;
  totalSpotsCount: number;
  filteredCount: number;
  onSelectLocation: (lat: number, lon: number, label: string) => void;
  onRadiusChange: (meters: number) => void;
  onKeywordChange: (value: string) => void;
  onCategoryChange: (category: FoodCategory | 'all') => void;
  onQuestChange: (quest: QuestId | null) => void;
  onOpenNowChange: (next: boolean) => void;
  onSortModeChange: (mode: SortMode) => void;
  onMobileViewChange: (view: MobileViewMode) => void;
  onToast: (message: string) => void;
}

export function FilterBar({
  locationLabel,
  radiusMeters,
  keyword,
  selectedCategory,
  activeQuest,
  openNowOnly,
  sortMode,
  mobileView,
  categoryCounts,
  totalSpotsCount,
  filteredCount,
  onSelectLocation,
  onRadiusChange,
  onKeywordChange,
  onCategoryChange,
  onQuestChange,
  onOpenNowChange,
  onSortModeChange,
  onMobileViewChange,
  onToast,
}: FilterBarProps) {
  const [cityQuery, setCityQuery] = useState<string>(locationLabel);
  const [geoResults, setGeoResults] = useState<GeocodeResult[]>([]);
  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [locatingMe, setLocatingMe] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const skipNextFetchRef = useRef<boolean>(true);
  const resultsForQueryRef = useRef<string>('');
  const submitAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    skipNextFetchRef.current = true;
    setCityQuery(locationLabel);
    setDropdownOpen(false);
    setHasSearched(false);
    setActiveIndex(-1);
  }, [locationLabel]);

  useEffect(() => {
    return () => {
      submitAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      setGeoResults([]);
      resultsForQueryRef.current = '';
      setHasSearched(false);
      setActiveIndex(-1);
      setGeoLoading(false);
      return;
    }

    setHasSearched(false);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setGeoLoading(true);
      setDropdownOpen(true);
      fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!res.ok) throw new Error('Geocode failed');
          return (await res.json()) as GeocodeResponse;
        })
        .then((data) => {
          if (controller.signal.aborted) return;
          const results = data.results ?? [];
          resultsForQueryRef.current = trimmed.toLowerCase();
          setGeoResults(results);
          setActiveIndex(results.length > 0 ? 0 : -1);
          setHasSearched(true);
          setDropdownOpen(true);
          setGeoLoading(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          resultsForQueryRef.current = trimmed.toLowerCase();
          setGeoResults([]);
          setActiveIndex(-1);
          setHasSearched(true);
          setGeoLoading(false);
        });
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery]);

  const handlePickGeocode = (item: GeocodeResult) => {
    playSfx('click');
    submitAbortRef.current?.abort();
    skipNextFetchRef.current = true;
    const displayLabel = item.shortName || item.label;
    setCityQuery(displayLabel);
    setDropdownOpen(false);
    setGeoResults([]);
    resultsForQueryRef.current = '';
    setHasSearched(false);
    setActiveIndex(-1);
    setGeoLoading(false);
    setSubmitting(false);
    onSelectLocation(item.lat, item.lon, displayLabel);
  };

  const handleCitySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      onToast('Enter at least 2 characters to search a city.');
      return;
    }

    // If we already have fresh autocomplete results for this exact query, pick immediately
    if (
      geoResults.length > 0 &&
      resultsForQueryRef.current === trimmed.toLowerCase()
    ) {
      const idx =
        activeIndex >= 0 && activeIndex < geoResults.length ? activeIndex : 0;
      handlePickGeocode(geoResults[idx]);
      return;
    }

    // Otherwise fetch immediately without waiting for debounce
    submitAbortRef.current?.abort();
    const controller = new AbortController();
    submitAbortRef.current = controller;

    playSfx('click');
    setSubmitting(true);
    setGeoLoading(true);
    setDropdownOpen(true);

    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('Geocode failed');
      const data = (await res.json()) as GeocodeResponse;
      if (controller.signal.aborted) return;

      const results = data.results ?? [];
      resultsForQueryRef.current = trimmed.toLowerCase();
      setGeoResults(results);
      setHasSearched(true);

      if (results.length > 0) {
        handlePickGeocode(results[0]);
        return;
      }

      setActiveIndex(-1);
      setDropdownOpen(true);
      onToast(`No matching city found for "${trimmed}" — try another spelling!`);
    } catch {
      if (controller.signal.aborted) return;
      onToast('Could not search cities right now — please try again.');
    } finally {
      if (!controller.signal.aborted) {
        setSubmitting(false);
        setGeoLoading(false);
      }
    }
  };

  const handleCityKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (geoResults.length > 0) {
        e.preventDefault();
        setDropdownOpen(true);
        setActiveIndex((prev) => (prev + 1) % geoResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (dropdownOpen && geoResults.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev <= 0 ? geoResults.length - 1 : prev - 1,
        );
      }
    } else if (e.key === 'Escape') {
      if (dropdownOpen) {
        e.preventDefault();
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    }
  };

  const showDropdown =
    dropdownOpen &&
    (geoLoading ||
      geoResults.length > 0 ||
      (hasSearched && cityQuery.trim().length >= 2));

  const handleNearMe = () => {
    playSfx('click');
    if (!('geolocation' in navigator)) {
      onToast('Geolocation is not supported in this browser.');
      return;
    }

    setLocatingMe(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let label = 'Near You';
        try {
          const res = await fetch(
            `/api/reverse?lat=${latitude.toFixed(5)}&lon=${longitude.toFixed(5)}`,
          );
          if (res.ok) {
            const data = (await res.json()) as ReverseGeocodeResponse;
            if (data.label) label = data.label;
          }
        } catch {
          // Fallback to 'Near You'
        }
        setLocatingMe(false);
        skipNextFetchRef.current = true;
        setCityQuery(label);
        setDropdownOpen(false);
        onSelectLocation(latitude, longitude, label);
        onToast(`Scouted location: ${label}`);
      },
      (err) => {
        setLocatingMe(false);
        if (err.code === err.PERMISSION_DENIED) {
          onToast('Location permission denied — search any city above instead!');
        } else if (err.code === err.TIMEOUT) {
          onToast('Location lookup timed out — try again or pick a city.');
        } else {
          onToast('Could not detect your location right now.');
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 300000,
      },
    );
  };

  return (
    <section
      aria-label="Search and filter local food spots"
      className="border-b-4 border-[#3D2314] bg-[#FFFDF7] text-[#3D2314]"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6">
        {/* Row 1: City Search + Near Me + Keyword Filter */}
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
          {/* City/Neighborhood Search with Autocomplete */}
          <div ref={dropdownRef} className="relative lg:col-span-5">
            <label htmlFor="bitebit-city-search" className="sr-only">
              Search city or neighborhood
            </label>
            <div className="flex items-stretch">
              <form
                onSubmit={handleCitySubmit}
                className="flex flex-1 items-stretch"
              >
                <div className="relative flex-1">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
                  >
                    <FoodSprite name="compass" size={18} />
                  </span>
                  <input
                    id="bitebit-city-search"
                    type="text"
                    role="combobox"
                    aria-expanded={showDropdown}
                    aria-controls="bitebit-city-listbox"
                    aria-autocomplete="list"
                    aria-activedescendant={
                      showDropdown && activeIndex >= 0
                        ? `bitebit-city-option-${activeIndex}`
                        : undefined
                    }
                    value={cityQuery}
                    onChange={(e) => {
                      setCityQuery(e.target.value);
                      setActiveIndex(-1);
                      setDropdownOpen(true);
                    }}
                    onKeyDown={handleCityKeyDown}
                    onFocus={() => {
                      if (
                        geoResults.length > 0 ||
                        geoLoading ||
                        (hasSearched && cityQuery.trim().length >= 2)
                      ) {
                        setDropdownOpen(true);
                      }
                    }}
                    placeholder="Search city or neighborhood..."
                    autoComplete="off"
                    className="h-10 w-full border-2 border-[#3D2314] bg-[#FFFDF7] pl-9 pr-8 text-sm font-medium text-[#3D2314] placeholder-[#8C6849] focus:bg-[#FFF9ED] focus:outline-none"
                  />
                  {geoLoading && (
                    <span
                      aria-label="Searching locations"
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#C44900]"
                      style={{ fontFamily: "'Silkscreen', monospace" }}
                    >
                      ...
                    </span>
                  )}
                </div>

                {/* GO Submit Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  aria-label="Warp to city"
                  className="ml-1.5 inline-flex h-10 shrink-0 items-center justify-center border-2 border-[#3D2314] bg-[#F48C06] px-3 text-xs font-bold text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314] transition-transform hover:bg-[#C44900] active:translate-y-0.5 disabled:opacity-60"
                  style={{ fontFamily: "'Silkscreen', monospace" }}
                >
                  {submitting ? '...' : 'GO'}
                </button>
              </form>

              {/* Near Me Button */}
              <button
                type="button"
                onClick={handleNearMe}
                disabled={locatingMe}
                className="ml-2 inline-flex h-10 shrink-0 items-center gap-1.5 border-2 border-[#3D2314] bg-[#2D6A4F] px-3 text-xs font-bold text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314] transition-transform hover:bg-[#245740] active:translate-y-0.5 disabled:opacity-60"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                <span aria-hidden="true">◎</span>
                <span>{locatingMe ? 'LOCATING...' : 'NEAR ME'}</span>
              </button>
            </div>

            {/* Autocomplete Dropdown */}
            {showDropdown && (
              <ul
                id="bitebit-city-listbox"
                role="listbox"
                aria-label="Location suggestions"
                className="absolute left-0 right-0 top-11 z-[1100] max-h-60 overflow-y-auto border-2 border-[#3D2314] bg-[#FFFDF7] shadow-[4px_4px_0_0_#3D2314]"
              >
                {geoLoading ? (
                  <li
                    role="status"
                    className="px-3 py-2.5 text-xs font-bold text-[#C44900]"
                    style={{ fontFamily: "'Silkscreen', monospace" }}
                  >
                    SCOUTING CITIES...
                  </li>
                ) : geoResults.length > 0 ? (
                  geoResults.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <li
                        key={`${item.lat}-${item.lon}-${item.label}`}
                        id={`bitebit-city-option-${idx}`}
                        role="option"
                        aria-selected={isActive}
                      >
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handlePickGeocode(item)}
                          className={`flex w-full items-center justify-between gap-2 border-b border-[#E8D5B5] px-3 py-2 text-left text-xs transition-colors ${
                            isActive
                              ? 'border-l-4 border-l-[#C44900] bg-[#FDEBC8]'
                              : 'hover:bg-[#FDEBC8]'
                          }`}
                        >
                          <span className="truncate font-semibold text-[#3D2314]">
                            {item.shortName || item.label}
                          </span>
                          <span className="shrink-0 text-[11px] text-[#7D5A3B]">
                            {item.country ?? ''}
                          </span>
                        </button>
                      </li>
                    );
                  })
                ) : (
                  <li className="px-3 py-2.5 text-xs font-medium text-[#7D5A3B]">
                    No matching cities found — try another spelling
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Local Keyword Filter */}
          <div className="lg:col-span-4">
            <label htmlFor="bitebit-keyword-filter" className="sr-only">
              Filter spots by name, cuisine, or tag
            </label>
            <div className="relative">
              <input
                id="bitebit-keyword-filter"
                type="search"
                value={keyword}
                onChange={(e) => onKeywordChange(e.target.value)}
                placeholder="Filter by name, cuisine, tag (e.g. matcha, vegan)..."
                className="h-10 w-full border-2 border-[#3D2314] bg-[#FFFDF7] px-3 pr-8 text-sm font-medium text-[#3D2314] placeholder-[#8C6849] focus:bg-[#FFF9ED] focus:outline-none"
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => onKeywordChange('')}
                  aria-label="Clear keyword filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-1 text-xs font-bold text-[#C44900] hover:text-[#3D2314]"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* RPG Radius Pills */}
          <div
            role="group"
            aria-label="Search radius"
            className="flex items-center gap-1.5 lg:col-span-3 lg:justify-end"
          >
            {RADIUS_OPTIONS.map((opt) => {
              const active = radiusMeters === opt.meters;
              return (
                <button
                  key={opt.meters}
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    onRadiusChange(opt.meters);
                  }}
                  aria-pressed={active}
                  className={`h-10 flex-1 border-2 border-[#3D2314] px-2 text-[11px] font-bold transition-transform active:translate-y-0.5 lg:flex-initial ${
                    active
                      ? 'bg-[#C44900] text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]'
                      : 'bg-[#F6E7CB] text-[#3D2314] hover:bg-[#FDEBC8]'
                  }`}
                  style={{ fontFamily: "'Silkscreen', monospace" }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Preset Cities + Open Now + Sort + Mobile List/Map Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Quick-pick preset cities */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="text-[10px] font-bold uppercase tracking-wider text-[#7D5A3B]"
              style={{ fontFamily: "'Silkscreen', monospace" }}
            >
              WARP:
            </span>
            {PRESET_CITIES.map((city) => {
              const isCurrent =
                locationLabel.toLowerCase() === city.label.toLowerCase() ||
                locationLabel.toLowerCase() === city.shortName.toLowerCase();
              return (
                <button
                  key={city.shortName}
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    onSelectLocation(city.lat, city.lon, city.label);
                  }}
                  className={`border border-[#3D2314] px-2 py-0.5 text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-[#3D2314] text-[#FFFDF7]'
                      : 'bg-[#F6E7CB] text-[#3D2314] hover:bg-[#F48C06] hover:text-[#FFFDF7]'
                  }`}
                >
                  {city.shortName}
                </button>
              );
            })}
          </div>

          {/* Right toggles: Open Now, Sort, Mobile List/Map */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Open Now Toggle */}
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onOpenNowChange(!openNowOnly);
              }}
              aria-pressed={openNowOnly}
              className={`inline-flex items-center gap-1.5 border-2 border-[#3D2314] px-2.5 py-1 text-[11px] font-bold transition-transform active:translate-y-0.5 ${
                openNowOnly
                  ? 'bg-[#2D6A4F] text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]'
                  : 'bg-[#FFFDF7] text-[#3D2314] hover:bg-[#F6E7CB]'
              }`}
              style={{ fontFamily: "'Silkscreen', monospace" }}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-2 w-2 border border-[#3D2314] ${
                  openNowOnly ? 'bg-[#95D5B2]' : 'bg-[#D6C2A3]'
                }`}
              />
              OPEN NOW
            </button>

            {/* Sort Toggle */}
            <div
              role="group"
              aria-label="Sort order"
              className="inline-flex border-2 border-[#3D2314] bg-[#F6E7CB]"
            >
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onSortModeChange('nearest');
                }}
                aria-pressed={sortMode === 'nearest'}
                className={`px-2 py-1 text-[11px] font-bold ${
                  sortMode === 'nearest'
                    ? 'bg-[#3D2314] text-[#FFFDF7]'
                    : 'text-[#3D2314] hover:bg-[#FDEBC8]'
                }`}
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                NEAREST
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onSortModeChange('saved');
                }}
                aria-pressed={sortMode === 'saved'}
                className={`border-l-2 border-[#3D2314] px-2 py-1 text-[11px] font-bold ${
                  sortMode === 'saved'
                    ? 'bg-[#3D2314] text-[#FFFDF7]'
                    : 'text-[#3D2314] hover:bg-[#FDEBC8]'
                }`}
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                SAVED FIRST
              </button>
            </div>

            {/* Mobile LIST | MAP toggle */}
            <div
              role="group"
              aria-label="Mobile view switcher"
              className="inline-flex border-2 border-[#3D2314] bg-[#F6E7CB] lg:hidden"
            >
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onMobileViewChange('list');
                }}
                aria-pressed={mobileView === 'list'}
                className={`px-2.5 py-1 text-[11px] font-bold ${
                  mobileView === 'list'
                    ? 'bg-[#F48C06] text-[#FFFDF7]'
                    : 'text-[#3D2314]'
                }`}
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                LIST ({filteredCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onMobileViewChange('map');
                }}
                aria-pressed={mobileView === 'map'}
                className={`border-l-2 border-[#3D2314] px-2.5 py-1 text-[11px] font-bold ${
                  mobileView === 'map'
                    ? 'bg-[#F48C06] text-[#FFFDF7]'
                    : 'text-[#3D2314]'
                }`}
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                MAP
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Horizontally Scrollable Sprite Category Chips */}
        <div
          role="group"
          aria-label="Food categories"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onCategoryChange('all');
            }}
            aria-pressed={selectedCategory === 'all'}
            className={`inline-flex shrink-0 items-center gap-1.5 border-2 border-[#3D2314] px-2.5 py-1.5 text-xs font-bold transition-transform active:translate-y-0.5 ${
              selectedCategory === 'all'
                ? 'bg-[#F48C06] text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]'
                : 'bg-[#FFFDF7] text-[#3D2314] hover:bg-[#F6E7CB]'
            }`}
          >
            <FoodSprite name="sparkles" size={18} />
            <span>All</span>
            <span className="border border-[#3D2314] bg-[#FFFDF7] px-1 text-[10px] text-[#3D2314]">
              {totalSpotsCount}
            </span>
          </button>

          {ALL_CATEGORIES.map((category) => {
            const count = categoryCounts[category] ?? 0;
            const active = selectedCategory === category;
            const label = CATEGORY_META[category]?.label ?? category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  playSfx('click');
                  onCategoryChange(active ? 'all' : category);
                }}
                aria-pressed={active}
                className={`inline-flex shrink-0 items-center gap-1.5 border-2 border-[#3D2314] px-2.5 py-1.5 text-xs font-bold transition-transform active:translate-y-0.5 ${
                  active
                    ? 'bg-[#F48C06] text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]'
                    : count === 0
                      ? 'bg-[#F7EFE2] text-[#8C6849] opacity-65 hover:opacity-100'
                      : 'bg-[#FFFDF7] text-[#3D2314] hover:bg-[#F6E7CB]'
                }`}
              >
                <FoodSprite name={category} size={20} />
                <span>{label}</span>
                <span className="border border-[#3D2314] bg-[#FFFDF7] px-1 text-[10px] text-[#3D2314]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 4: Craving Quests Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="text-[10px] font-bold uppercase tracking-wider text-[#C44900]"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            ★ CRAVING QUESTS:
          </span>
          {QUEST_OPTIONS.map((quest) => {
            const active = activeQuest === quest.id;
            return (
              <button
                key={quest.id}
                type="button"
                onClick={() => {
                  playSfx('click');
                  onQuestChange(active ? null : quest.id);
                }}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 border-2 border-[#3D2314] px-2.5 py-1 text-xs font-bold transition-transform active:translate-y-0.5 ${
                  active
                    ? 'bg-[#C44900] text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]'
                    : 'bg-[#F6E7CB] text-[#3D2314] hover:bg-[#FDEBC8]'
                }`}
              >
                <FoodSprite name={quest.sprite} size={16} />
                <span>{quest.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
