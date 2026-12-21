import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { FoodSpot } from '../../shared/types';
import { spriteToSvgString } from '../sprites/pixelSprites';
import { playSfx } from '../utils/sfx';

interface PixelMapProps {
  center: { lat: number; lon: number };
  radiusMeters: number;
  spots: FoodSpot[];
  selectedSpotId: string | null;
  onSelectSpot: (spot: FoodSpot) => void;
  onSearchThisArea: (lat: number, lon: number) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function zoomForRadius(radiusMeters: number): number {
  if (radiusMeters <= 900) return 15;
  if (radiusMeters <= 2500) return 14;
  return 13;
}

export function PixelMap({
  center,
  radiusMeters,
  spots,
  selectedSpotId,
  onSelectSpot,
  onSearchThisArea,
}: PixelMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const centerMarkerRef = useRef<L.Marker | null>(null);
  const centerPropRef = useRef(center);
  const radiusPropRef = useRef(radiusMeters);
  const onSelectSpotRef = useRef(onSelectSpot);
  const programmaticMoveRef = useRef<boolean>(false);

  const [movedCenter, setMovedCenter] = useState<{ lat: number; lon: number } | null>(null);

  centerPropRef.current = center;
  radiusPropRef.current = radiusMeters;
  onSelectSpotRef.current = onSelectSpot;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [centerPropRef.current.lat, centerPropRef.current.lon],
      zoom: zoomForRadius(radiusPropRef.current),
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    const handleMoveEnd = () => {
      if (programmaticMoveRef.current) {
        programmaticMoveRef.current = false;
        return;
      }
      const mapCenter = map.getCenter();
      const searchLatLng = L.latLng(
        centerPropRef.current.lat,
        centerPropRef.current.lon,
      );
      const distanceMoved = mapCenter.distanceTo(searchLatLng);
      const threshold = Math.max(250, radiusPropRef.current * 0.35);

      if (distanceMoved > threshold) {
        setMovedCenter({ lat: mapCenter.lat, lon: mapCenter.lng });
      } else {
        setMovedCenter(null);
      }
    };

    map.on('moveend', handleMoveEnd);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      map.off('moveend', handleMoveEnd);
      markersLayer.clearLayers();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      radiusCircleRef.current = null;
      centerMarkerRef.current = null;
    };
  }, []);

  // Update search center, radius circle, and center marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    setMovedCenter(null);

    if (radiusCircleRef.current) {
      radiusCircleRef.current.remove();
    }
    radiusCircleRef.current = L.circle([center.lat, center.lon], {
      radius: radiusMeters,
      color: '#C44900',
      weight: 2.5,
      dashArray: '8 6',
      fillColor: '#F48C06',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(map);

    if (centerMarkerRef.current) {
      centerMarkerRef.current.remove();
    }
    const centerIcon = L.divIcon({
      className: 'bitebit-center-marker',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `
        <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;inset:0;background:#F48C06;opacity:0.35;border:2px solid #C44900;animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="position:relative;width:12px;height:12px;background:#C44900;border:2px solid #FFFDF7;box-shadow:0 0 0 2px #3D2314;"></span>
        </div>
      `,
    });
    centerMarkerRef.current = L.marker([center.lat, center.lon], {
      icon: centerIcon,
      interactive: false,
      zIndexOffset: 200,
    }).addTo(map);

    programmaticMoveRef.current = true;
    map.setView([center.lat, center.lon], zoomForRadius(radiusMeters), {
      animate: true,
    });
  }, [center.lat, center.lon, radiusMeters]);

  // Render pixel food sprite markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    for (const spot of spots) {
      const isSelected = spot.id === selectedSpotId;
      const svg = spriteToSvgString(spot.category, 24);
      const safeName = escapeHtml(spot.name);

      const badgeBg = isSelected ? '#F48C06' : '#FFFDF7';
      const badgeBorder = '#3D2314';
      const bounceClass = isSelected ? 'animate-pixel-bounce' : '';

      const labelHtml = isSelected
        ? `<div style="position:absolute;bottom:42px;left:50%;transform:translateX(-50%);white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis;background:#3D2314;color:#FFFDF7;border:2px solid #FFFDF7;padding:2px 6px;font-size:11px;font-weight:700;font-family:'Plus Jakarta Sans',sans-serif;box-shadow:2px 2px 0 0 rgba(61,35,20,0.5);pointer-events:none;">${safeName}</div>`
        : '';

      const icon = L.divIcon({
        className: 'bitebit-spot-marker',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        html: `
          <div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
            ${labelHtml}
            <div class="${bounceClass}" style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;background:${badgeBg};border:2px solid ${badgeBorder};box-shadow:3px 3px 0 0 #3D2314;cursor:pointer;transition:transform 120ms ease;">
              ${svg}
            </div>
          </div>
        `,
      });

      const marker = L.marker([spot.lat, spot.lon], {
        icon,
        title: spot.name,
        zIndexOffset: isSelected ? 1000 : 100,
      });

      marker.on('click', () => {
        playSfx('click');
        onSelectSpotRef.current(spot);
      });

      marker.addTo(layer);
    }
  }, [spots, selectedSpotId]);

  // Smoothly pan to selected spot
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedSpotId) return;
    const spot = spots.find((s) => s.id === selectedSpotId);
    if (!spot) return;

    programmaticMoveRef.current = true;
    map.panTo([spot.lat, spot.lon], { animate: true, duration: 0.45 });
  }, [selectedSpotId, spots]);

  const handleSearchAreaClick = () => {
    if (!movedCenter) return;
    playSfx('click');
    const target = movedCenter;
    setMovedCenter(null);
    onSearchThisArea(target.lat, target.lon);
  };

  return (
    <div className="relative h-full min-h-[420px] w-full overflow-hidden border-2 border-[#3D2314] bg-[#F6E7CB] shadow-[4px_4px_0_0_#3D2314]">
      <div
        ref={containerRef}
        className="pixel-leaflet-map h-full w-full"
        aria-label="Interactive local food map"
      />

      {/* Floating Search This Area button when panned */}
      {movedCenter && (
        <div className="pointer-events-none absolute left-0 right-0 top-3 z-[800] flex justify-center px-3">
          <button
            type="button"
            onClick={handleSearchAreaClick}
            className="pointer-events-auto inline-flex items-center gap-1.5 border-2 border-[#3D2314] bg-[#F48C06] px-3.5 py-2 text-xs font-bold text-[#FFFDF7] shadow-[3px_3px_0_0_#3D2314] transition-transform hover:bg-[#C44900] active:translate-y-0.5"
            style={{ fontFamily: "'Silkscreen', monospace" }}
          >
            <span aria-hidden="true">↻</span>
            <span>SEARCH THIS AREA</span>
          </button>
        </div>
      )}

      {/* Map Legend Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[700] hidden items-center gap-2 border-2 border-[#3D2314] bg-[#FFFDF7]/95 px-2.5 py-1 text-[11px] font-semibold text-[#3D2314] shadow-[2px_2px_0_0_#3D2314] sm:inline-flex">
        <span className="inline-block h-2.5 w-2.5 border border-[#3D2314] bg-[#C44900]" />
        <span>Center</span>
        <span className="text-[#8C6849]">·</span>
        <span>{spots.length} bites plotted</span>
      </div>
    </div>
  );
}
