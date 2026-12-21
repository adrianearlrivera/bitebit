import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  FoodCategory,
  FoodSpot,
  QuestId,
  ReverseGeocodeResponse,
} from '../shared/types';
import {
  FilterBar,
  PRESET_CITIES,
  type MobileViewMode,
  type SortMode,
} from './components/FilterBar';
import { FoodDexModal } from './components/FoodDexModal';
import { FoodSprite } from './components/FoodSprite';
import { GachaModal } from './components/GachaModal';
import { Header } from './components/Header';
import { PixelMap } from './components/PixelMap';
import { SpotCard } from './components/SpotCard';
import { SpotDetail } from './components/SpotDetail';
import { useFoodDex } from './hooks/useFoodDex';
import { usePlaces } from './hooks/usePlaces';
import { playSfx } from './utils/sfx';

const DEFAULT_CITY = PRESET_CITIES[0]; // Soho, London (51.5136, -0.1365)

const EMPTY_CATEGORY_COUNTS: Record<FoodCategory, number> = {
  ramen: 0,
  pizza: 0,
  burger: 0,
  coffee: 0,
  bakery: 0,
  taco: 0,
  sushi: 0,
  boba: 0,
  icecream: 0,
  bento: 0,
  bar: 0,
  restaurant: 0,
};

export function App() {
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: DEFAULT_CITY.lat,
    lon: DEFAULT_CITY.lon,
  });
  const [locationLabel, setLocationLabel] = useState<string>(DEFAULT_CITY.label);
  const [radiusMeters, setRadiusMeters] = useState<number>(800);

  // Filters
  const [keyword, setKeyword] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<FoodCategory | 'all'>('all');
  const [activeQuest, setActiveQuest] = useState<QuestId | null>(null);
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<SortMode>('nearest');

  // UI state
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<MobileViewMode>('list');
  const [gachaOpen, setGachaOpen] = useState<boolean>(false);
  const [dexOpen, setDexOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const listTopRef = useRef<HTMLDivElement | null>(null);

  const { spots, loading, error, source, refetch } = usePlaces(
    center.lat,
    center.lon,
    radiusMeters,
  );
  const dex = useFoodDex();

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Count spots by category across current area results
  const categoryCounts = useMemo(() => {
    const counts: Record<FoodCategory, number> = { ...EMPTY_CATEGORY_COUNTS };
    for (const spot of spots) {
      counts[spot.category] = (counts[spot.category] ?? 0) + 1;
    }
    return counts;
  }, [spots]);

  // Apply local filters + sorting
  const filteredSpots = useMemo(() => {
    const q = keyword.trim().toLowerCase();

    const filtered = spots.filter((spot) => {
      if (selectedCategory !== 'all' && spot.category !== selectedCategory) {
        return false;
      }
      if (activeQuest && !spot.quests.includes(activeQuest)) {
        return false;
      }
      if (openNowOnly && spot.openStatus !== 'open') {
        return false;
      }
      if (q) {
        const haystack = [
          spot.name,
          spot.cuisineLabel,
          spot.address,
          spot.amenity,
          ...spot.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'saved') {
        const aSaved = dex.isSaved(a.id) ? 1 : 0;
        const bSaved = dex.isSaved(b.id) ? 1 : 0;
        if (aSaved !== bSaved) return bSaved - aSaved;
      }
      return a.distanceKm - b.distanceKm;
    });
  }, [spots, selectedCategory, activeQuest, openNowOnly, keyword, sortMode, dex]);

  const selectedSpot = useMemo(
    () =>
      filteredSpots.find((s) => s.id === selectedSpotId) ??
      spots.find((s) => s.id === selectedSpotId) ??
      null,
    [filteredSpots, spots, selectedSpotId],
  );

  const unknownHoursCount = useMemo(
    () => spots.filter((s) => s.openStatus === 'unknown').length,
    [spots],
  );

  const hasNonOpenNowFilters =
    selectedCategory !== 'all' ||
    activeQuest !== null ||
    keyword.trim().length > 0;

  const hasActiveFilters = hasNonOpenNowFilters || openNowOnly;

  const handleResetFilters = () => {
    playSfx('click');
    setSelectedCategory('all');
    setActiveQuest(null);
    setOpenNowOnly(false);
    setKeyword('');
  };

  const handleSelectLocation = (lat: number, lon: number, label: string) => {
    setCenter({ lat, lon });
    setLocationLabel(label);
    setSelectedSpotId(null);
    setKeyword('');
    setSelectedCategory('all');
    setActiveQuest(null);
  };

  const handleSearchThisArea = async (lat: number, lon: number) => {
    setCenter({ lat, lon });
    setSelectedSpotId(null);
    setLocationLabel('Scouting map area...');
    try {
      const res = await fetch(
        `/api/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as ReverseGeocodeResponse;
        if (data.label) {
          setLocationLabel(data.label);
          return;
        }
      }
    } catch {
      // Fallback below
    }
    setLocationLabel(`${lat.toFixed(3)}, ${lon.toFixed(3)}`);
  };

  const handleSelectSpot = useCallback((spot: FoodSpot) => {
    setSelectedSpotId(spot.id);
    if (listTopRef.current) {
      listTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const handleToggleSave = useCallback(
    (spot: FoodSpot) => {
      const nowSaved = dex.toggleSave(spot);
      playSfx(nowSaved ? 'heart' : 'click');
      showToast(
        nowSaved
          ? `Saved "${spot.name}" to your Food Dex!`
          : `Removed "${spot.name}" from Food Dex.`,
      );
    },
    [dex, showToast],
  );

  const handleToggleStamp = useCallback(
    (spot: FoodSpot) => {
      const nowStamped = dex.toggleStamp(spot);
      playSfx(nowStamped ? 'stamp' : 'click');
      showToast(
        nowStamped
          ? `★ Stamped "${spot.name}" as visited!`
          : `Unstamped "${spot.name}".`,
      );
    },
    [dex, showToast],
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF4E4] text-[#3D2314]">
      <Header
        savedCount={dex.savedCount}
        stampedCount={dex.stampedCount}
        activeSpotCount={filteredSpots.length}
        onOpenGacha={() => setGachaOpen(true)}
        onOpenDex={() => setDexOpen(true)}
      />

      <FilterBar
        locationLabel={locationLabel}
        radiusMeters={radiusMeters}
        keyword={keyword}
        selectedCategory={selectedCategory}
        activeQuest={activeQuest}
        openNowOnly={openNowOnly}
        sortMode={sortMode}
        mobileView={mobileView}
        categoryCounts={categoryCounts}
        totalSpotsCount={spots.length}
        filteredCount={filteredSpots.length}
        onSelectLocation={handleSelectLocation}
        onRadiusChange={setRadiusMeters}
        onKeywordChange={setKeyword}
        onCategoryChange={setSelectedCategory}
        onQuestChange={setActiveQuest}
        onOpenNowChange={setOpenNowOnly}
        onSortModeChange={setSortMode}
        onMobileViewChange={setMobileView}
        onToast={showToast}
      />

      {/* Main Split View: List + Interactive Pixel Map */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-12">
        {/* Left Pane: Detail Drawer + Scrollable Spot Cards */}
        <section
          aria-label="Local food spots list"
          className={`flex flex-col gap-3 lg:col-span-5 ${
            mobileView === 'map' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div ref={listTopRef} className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#6B4226]">
              {loading ? (
                <span>Scouting {locationLabel}...</span>
              ) : (
                <>
                  Showing{' '}
                  <span className="text-[#3D2314]">{filteredSpots.length}</span>{' '}
                  {filteredSpots.length === 1 ? 'spot' : 'spots'} near{' '}
                  <span className="text-[#C44900]">{locationLabel}</span>
                </>
              )}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="border border-[#3D2314] bg-[#F6E7CB] px-2 py-0.5 text-[10px] font-bold text-[#3D2314] hover:bg-[#FDEBC8]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                RESET FILTERS
              </button>
            )}
          </div>

          {/* Highlighted Spot Detail Drawer */}
          {selectedSpot && (
            <SpotDetail
              spot={selectedSpot}
              dexEntry={dex.getEntry(selectedSpot.id)}
              onClose={() => setSelectedSpotId(null)}
              onToggleSave={handleToggleSave}
              onToggleStamp={handleToggleStamp}
              onUpdateNote={dex.updateNote}
              onToast={showToast}
            />
          )}

          {/* Loading State */}
          {loading ? (
            <div className="flex flex-col items-center justify-center border-2 border-[#3D2314] bg-[#FFFDF7] px-6 py-14 text-center shadow-[4px_4px_0_0_#3D2314]">
              <div className="flex items-center gap-3">
                <FoodSprite name="ramen" size={34} className="animate-pixel-float" />
                <FoodSprite
                  name="pizza"
                  size={34}
                  className="animate-pixel-float [animation-delay:0.25s]"
                />
                <FoodSprite
                  name="boba"
                  size={34}
                  className="animate-pixel-float [animation-delay:0.5s]"
                />
              </div>
              <p
                className="mt-4 text-xs font-bold tracking-wider text-[#C44900]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                SCOUTING LOCAL CRUMBS...
              </p>
              <p className="mt-1 text-xs text-[#6B4226]">
                Querying OpenStreetMap eateries around {locationLabel}
              </p>
            </div>
          ) : error ? (
            /* Error State */
            <div className="flex flex-col items-center justify-center border-2 border-[#3D2314] bg-[#FFF5E1] px-6 py-10 text-center shadow-[4px_4px_0_0_#3D2314]">
              <FoodSprite name="compass" size={40} />
              <p
                className="mt-3 text-xs font-bold text-[#9D0208]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                FOOD RADAR JAMMED!
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#6B4226]">{error}</p>
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  refetch();
                }}
                className="mt-4 border-2 border-[#3D2314] bg-[#F48C06] px-4 py-2 text-xs font-bold text-[#FFFDF7] shadow-[3px_3px_0_0_#3D2314] hover:bg-[#C44900]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                RETRY SCOUT
              </button>
            </div>
          ) : filteredSpots.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center border-2 border-[#3D2314] bg-[#FFFDF7] px-6 py-10 text-center shadow-[4px_4px_0_0_#3D2314]">
              <FoodSprite name="bakery" size={42} className="animate-pixel-float" />
              <p
                className="mt-3 text-xs font-bold text-[#3D2314]"
                style={{ fontFamily: "'Silkscreen', monospace" }}
              >
                NO CRUMBS MATCHED!
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#6B4226]">
                {openNowOnly && spots.length > 0
                  ? unknownHoursCount > 0
                    ? `Open Now is hiding ${unknownHoursCount} nearby ${unknownHoursCount === 1 ? 'spot' : 'spots'} because many OpenStreetMap listings don't include opening hours.`
                    : "None of the matching spots are marked open right now. Some OpenStreetMap spots don't list opening hours."
                  : hasActiveFilters
                    ? 'Try clearing a category, craving quest, or keyword filter.'
                    : 'Try expanding your search radius or warping to another neighborhood.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {openNowOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      setOpenNowOnly(false);
                    }}
                    className="border-2 border-[#3D2314] bg-[#2D6A4F] px-3 py-1.5 text-xs font-bold text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314] hover:bg-[#245740]"
                    style={{ fontFamily: "'Silkscreen', monospace" }}
                  >
                    SHOW ALL SPOTS
                  </button>
                )}
                {(hasNonOpenNowFilters || (!openNowOnly && hasActiveFilters)) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="border-2 border-[#3D2314] bg-[#F48C06] px-3 py-1.5 text-xs font-bold text-[#FFFDF7] shadow-[2px_2px_0_0_#3D2314]"
                    style={{ fontFamily: "'Silkscreen', monospace" }}
                  >
                    RESET FILTERS
                  </button>
                )}
                {radiusMeters < 5000 && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      setRadiusMeters(radiusMeters < 2000 ? 2000 : 5000);
                    }}
                    className="border-2 border-[#3D2314] bg-[#F6E7CB] px-3 py-1.5 text-xs font-bold text-[#3D2314] shadow-[2px_2px_0_0_#3D2314]"
                    style={{ fontFamily: "'Silkscreen', monospace" }}
                  >
                    EXPAND RADIUS
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Spot Cards List */
            <div className="flex flex-col gap-2.5 lg:max-h-[calc(100vh-260px)] lg:overflow-y-auto lg:pr-1">
              {filteredSpots.map((spot) => (
                <SpotCard
                  key={spot.id}
                  spot={spot}
                  selected={spot.id === selectedSpotId}
                  saved={dex.isSaved(spot.id)}
                  stamped={dex.isStamped(spot.id)}
                  onSelect={handleSelectSpot}
                />
              ))}
            </div>
          )}
        </section>

        {/* Right Pane: Interactive Pixel Leaflet Map */}
        <section
          aria-label="Interactive food map"
          className={`h-[62vh] min-h-[420px] lg:sticky lg:top-4 lg:col-span-7 lg:h-[calc(100vh-220px)] ${
            mobileView === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          <PixelMap
            center={center}
            radiusMeters={radiusMeters}
            spots={filteredSpots}
            selectedSpotId={selectedSpotId}
            onSelectSpot={(spot) => {
              handleSelectSpot(spot);
              if (mobileView === 'map') {
                setMobileView('list');
              }
            }}
            onSearchThisArea={handleSearchThisArea}
          />
        </section>
      </main>

      {/* Cozy Pixel Footer */}
      <footer className="mt-auto border-t-4 border-[#3D2314] bg-[#F6E7CB] px-4 py-4 text-xs text-[#6B4226] sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FoodSprite name="coffee" size={18} />
            <FoodSprite name="taco" size={18} />
            <FoodSprite name="icecream" size={18} />
            <span className="font-semibold text-[#3D2314]">
              BiteBit — Cozy 8-Bit Local Food Finder
            </span>
          </div>

          <p className="text-[11px]">
            Map &amp; POI data{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="font-bold underline hover:text-[#C44900]"
            >
              © OpenStreetMap contributors (ODbL)
            </a>
            {source ? ` · Source: ${source}` : ''}
          </p>
        </div>
      </footer>

      {/* Modals */}
      <GachaModal
        open={gachaOpen}
        spots={filteredSpots}
        isSaved={dex.isSaved}
        onClose={() => setGachaOpen(false)}
        onViewOnMap={(spot) => {
          setSelectedSpotId(spot.id);
          setMobileView('map');
        }}
        onToggleSave={handleToggleSave}
      />

      <FoodDexModal
        open={dexOpen}
        entries={dex.entries}
        onClose={() => setDexOpen(false)}
        onToggleSave={handleToggleSave}
        onToggleStamp={handleToggleStamp}
        onUpdateNote={dex.updateNote}
      />

      {/* Bottom Pixel Toast Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-[1600] -translate-x-1/2 border-2 border-[#3D2314] bg-[#3D2314] px-4 py-2 text-xs font-bold text-[#FFFDF7] shadow-[4px_4px_0_0_#F48C06]"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
