'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Map as MaplibreMap, MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import MapKnowledgeGraph, { EnrichedGraph } from './MapKnowledgeGraph';
import GraphLens from './GraphLens';

const Map    = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Map),    { ssr: false });
const Marker = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Marker), { ssr: false });

export type CityPin = {
  id: number; name: string; lat: number; lng: number; probability: number;
  label: string; description: string; imageUrl: string; wikiUrl: string; summary: string; graph: string;
};

interface GlobeMapProps {
  pins: CityPin[];
  activePinId: number | null;
  cameraTrigger: number;
  onPinClick: (pin: CityPin) => void;
  onMapClick: () => void;
  enrichedGraphs?: Record<number, EnrichedGraph>;
}

const LENS_DIAMETER_PX = 264;
const LENS_CONTENT_FRACTION = 0.333;
const MAPLIBRE_TILE_SIZE = 512;
const LENS_FADE_RANGE = 1.0;
const MAX_ZOOM = 16;
const MIN_ZOOM = 1.5;

function lensInnerZoom(maxDistKm: number, centerLat: number, diameterPx: number): number {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const safeDist = Math.max(maxDistKm, 0.05);
  const z = Math.log2((LENS_CONTENT_FRACTION * diameterPx * 40075 * cosLat) / (MAPLIBRE_TILE_SIZE * safeDist));
  return Math.min(MAX_ZOOM, Math.max(2, z));
}

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

function PinPopup({ pin }: { pin: CityPin }) {
  return (
    <div
      style={{
        position: 'absolute', bottom: 'calc(100% + 20px)', left: '50%', transform: 'translateX(-50%)',
        width: '240px', background: 'var(--brand-white, #ffffff)', border: `1px solid var(--brand-muted, #676f9d)`,
        borderRadius: '12px', overflow: 'hidden', pointerEvents: 'none', zIndex: 1000,
        boxShadow: '0 12px 40px rgba(45, 50, 80, 0.15)',
      }}
    >
      <img
        src={pin.imageUrl} alt={pin.name}
        style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }}
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
      />
      <div style={{ padding: '14px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--brand-accent, #f9b17a)', flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--brand-navy, #2d3250)', letterSpacing: '0.01em' }}>
            {pin.name}
          </p>
        </div>
        <p style={{ margin: 0, fontSize: '12px', lineHeight: '1.45', color: 'var(--brand-muted, #676f9d)' }}>
          {pin.description}
        </p>
      </div>
      <div style={{
        position: 'absolute', bottom: '-8px', left: '50%', transform: 'translateX(-50%)',
        width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent',
        borderTop: `8px solid var(--brand-white, #ffffff)`,
      }} />
    </div>
  );
}

export default function GlobeMap({ pins, activePinId, cameraTrigger, onPinClick, onMapClick, enrichedGraphs }: GlobeMapProps) {
  const mapRef     = useRef<MaplibreMap | null>(null);
  const trackRef   = useRef<HTMLDivElement | null>(null);
  const isFirstFly = useRef(true);

  const [mapLoaded,  setMapLoaded]  = useState(false);
  const [hoveredPin, setHoveredPin] = useState<number | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(2);
  const [isDraggingZoom, setIsDraggingZoom] = useState(false);

  const topCity = pins.length > 0 ? [...pins].reduce((best, c) => (c.probability > best.probability ? c : best)) : null;

  const lensConfigs = useMemo(() => {
    if (!enrichedGraphs) return [];
    return Object.entries(enrichedGraphs)
      .map(([pinIdStr, graph]) => {
        if (graph.nodes.length === 0) return null;
        const pinId = Number(pinIdStr);
        const lats = graph.nodes.map((n) => n.lat);
        const lngs = graph.nodes.map((n) => n.lng);
        const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
        const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
        const maxDist = Math.max(...graph.nodes.map((n) => haversineKm(centerLat, centerLng, n.lat, n.lng)), 0.05);
        const innerZoom = lensInnerZoom(maxDist, centerLat, LENS_DIAMETER_PX);
        const bounds: [[number, number], [number, number]] = [
          [Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)],
        ];
        return { pinId, graph, centerLat, centerLng, zoom: innerZoom, bounds };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [enrichedGraphs]);

  const allGraphs = useMemo(() => lensConfigs.map((c) => c.graph), [lensConfigs]);

  const visibleMainGraphs = useMemo(() => {
    if (activePinId !== null) {
      const activeCfg = lensConfigs.find(c => c.pinId === activePinId);
      return activeCfg ? [activeCfg.graph] : [];
    }
    if (mapZoom < 6.5) return [];
    return allGraphs;
  }, [activePinId, mapZoom, lensConfigs, allGraphs]);

  useEffect(() => {
    if (!mapLoaded || !mapRef.current || isFirstFly.current) return;

    if (activePinId) {
      const cfg = lensConfigs.find((c) => c.pinId === activePinId);
      const activePin = pins.find((p) => p.id === activePinId);

      if (cfg && cfg.graph.nodes.length > 1 && activePin) {
        const targetLat = activePin.lat;
        const targetLng = activePin.lng;

        let maxLatDiff = 0;
        let maxLngDiff = 0;

        cfg.graph.nodes.forEach(node => {
          maxLatDiff = Math.max(maxLatDiff, Math.abs(node.lat - targetLat));
          maxLngDiff = Math.max(maxLngDiff, Math.abs(node.lng - targetLng));
        });

        // Distance Capping: Prevents massive outliers (like countries) from forcing the zoom out
        const DISTANCE_CAP = 0.6; // ~65km visual radius
        maxLatDiff = Math.min(maxLatDiff, DISTANCE_CAP);
        maxLngDiff = Math.min(maxLngDiff, DISTANCE_CAP);

        maxLatDiff = Math.max(maxLatDiff * 1.15, 0.05);
        maxLngDiff = Math.max(maxLngDiff * 1.15, 0.05);

        const symmetricBounds: [[number, number], [number, number]] = [
          [targetLng - maxLngDiff, targetLat - maxLatDiff],
          [targetLng + maxLngDiff, targetLat + maxLatDiff]
        ];

        mapRef.current.fitBounds(symmetricBounds, {
          padding: { top: 80, bottom: 80, left: 480, right: 80 },
          duration: 1500,
          essential: true,
          maxZoom: MAX_ZOOM
        });
      } else if (activePin) {
        mapRef.current.flyTo({
          center: [activePin.lng, activePin.lat],
          zoom: 12,
          padding: { top: 80, bottom: 80, left: 480, right: 80 },
          duration: 1500,
          essential: true
        });
      }
    } else {
      if (pins.length === 1 && topCity) {
        mapRef.current.flyTo({ center: [topCity.lng, topCity.lat], zoom: 6, padding: { top: 80, bottom: 80, left: 80, right: 80 }, duration: 1500, essential: true });
      } else {
        const lngs = pins.map((p) => p.lng);
        const lats = pins.map((p) => p.lat);
        mapRef.current.fitBounds(
          [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
          { padding: { top: 120, bottom: 120, left: 120, right: 120 }, duration: 1500, essential: true }
        );
      }
    }
  }, [activePinId, cameraTrigger, mapLoaded, pins, lensConfigs, topCity]);

  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !topCity) return;
    if (!isFirstFly.current) return;
    if (pins.length === 1) {
      mapRef.current.flyTo({ center: [topCity.lng, topCity.lat], zoom: 6, padding: { top: 80, bottom: 80, left: 80, right: 80 }, duration: 2000, essential: true });
    } else {
      const lngs = pins.map((p) => p.lng);
      const lats = pins.map((p) => p.lat);
      mapRef.current.fitBounds(
        [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
        { padding: { top: 120, bottom: 120, left: 120, right: 120 }, duration: 2000, essential: true }
      );
    }
    isFirstFly.current = false;
  }, [mapLoaded, pins, topCity]);

  const handleMapLoad = useCallback((evt: { target: MaplibreMap }) => {
    mapRef.current = evt.target;
    setMapLoaded(true);
    setMapZoom(evt.target.getZoom());
  }, []);

  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    const m = mapRef.current;
    const onZoom = () => setMapZoom(m.getZoom());
    m.on('zoom', onZoom);
    return () => { m.off('zoom', onZoom); };
  }, [mapLoaded]);

  const handleMapClick = useCallback((e: MapMouseEvent) => {
    if (!mapRef.current) return;
    const point = e.point;

    for (const cfg of lensConfigs) {
      const isLensVisible = (activePinId === cfg.pinId) || (!activePinId && hoveredPin === cfg.pinId);
      if (!isLensVisible) continue;

      const opacity = Math.max(0, Math.min(1, (cfg.zoom - mapZoom) / LENS_FADE_RANGE));
      if (opacity >= 0.01) {
        const screen = mapRef.current.project([cfg.centerLng, cfg.centerLat]);
        const dx = point.x - screen.x;
        const dy = point.y - screen.y;
        if (Math.sqrt(dx * dx + dy * dy) <= LENS_DIAMETER_PX / 2) {
          const pin = pins.find((p) => p.id === cfg.pinId);
          if (pin) {
            if (e.originalEvent.ctrlKey || e.originalEvent.metaKey) {
               if (pin.wikiUrl) {
                 const qid = pin.wikiUrl.split('/').pop();
                 window.open(`https://www.wikidata.org/wiki/${qid}`, '_blank');
               }
            } else {
               onPinClick(pin);
            }
            return;
          }
        }
      }
    }
    onMapClick();
  }, [lensConfigs, mapZoom, pins, onPinClick, onMapClick, activePinId, hoveredPin]);

  const handleMouseMove = useCallback((e: MapMouseEvent) => {
    if (!mapRef.current) return;
    let isHoveringLens = false;
    const point = e.point;

    for (const cfg of lensConfigs) {
      const isLensVisible = (activePinId === cfg.pinId) || (!activePinId && hoveredPin === cfg.pinId);
      if (!isLensVisible) continue;

      const opacity = Math.max(0, Math.min(1, (cfg.zoom - mapZoom) / LENS_FADE_RANGE));
      if (opacity >= 0.01) {
        const screen = mapRef.current.project([cfg.centerLng, cfg.centerLat]);
        const dx = point.x - screen.x;
        const dy = point.y - screen.y;
        if (Math.sqrt(dx * dx + dy * dy) <= LENS_DIAMETER_PX / 2) {
          isHoveringLens = true;
          break;
        }
      }
    }
    mapRef.current.getCanvas().style.cursor = isHoveringLens ? 'pointer' : '';
  }, [lensConfigs, mapZoom, activePinId, hoveredPin]);

  const updateZoomFromEvent = (e: React.PointerEvent) => {
    if (!trackRef.current || !mapRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    let y = e.clientY - rect.top;
    y = Math.max(0, Math.min(rect.height, y));
    const percent = 1 - (y / rect.height);
    const newZoom = MIN_ZOOM + percent * (MAX_ZOOM - MIN_ZOOM);
    mapRef.current.jumpTo({ zoom: newZoom });
  };

  const handleZoomDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setIsDraggingZoom(true);
    updateZoomFromEvent(e);
  };

  const handleZoomDragMove = (e: React.PointerEvent) => {
    if (!isDraggingZoom) return;
    updateZoomFromEvent(e);
  };

  const handleZoomDragEnd = (e: React.PointerEvent) => {
    setIsDraggingZoom(false);
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  if (!topCity) return null;

  const zoomPercent = Math.max(0, Math.min(100, ((mapZoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100));
  const isFocusMode = activePinId !== null;

  return (
    <>
      <style>{`
        @keyframes radar-pulse {
          0% { transform: scale(1); opacity: 0.8; }
          70% { transform: scale(2.5); opacity: 0; }
          100% { transform: scale(2.5); opacity: 0; }
        }
      `}</style>
      <div className="w-full h-full" style={{ position: 'relative', backgroundColor: 'var(--brand-white, #ffffff)' }}>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2.5 bg-[#2d3250]/90 backdrop-blur-xl text-white px-4 py-2.5 rounded-full text-xs font-semibold border border-[#676f9d]/40 shadow-[0_8px_20px_rgba(0,0,0,0.3)] pointer-events-none z-40">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--brand-accent, #f9b17a)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
          </svg>
          <span className="tracking-wide">
            <kbd className="bg-[#424769] text-[#f9b17a] px-1.5 py-0.5 rounded mr-1.5 border border-[#676f9d]/30 font-sans shadow-sm">Ctrl / ⌘</kbd>
            + Click to open Wikidata
          </span>
        </div>

        <div className="absolute bottom-8 right-8 z-40 flex flex-col items-center bg-[#2d3250]/95 backdrop-blur-xl border border-[#676f9d]/30 rounded-full shadow-[0_12px_40px_rgba(0,0,0,0.4)] py-4 px-2.5 transition-all">
          <button
            onClick={() => mapRef.current?.zoomTo(Math.min(mapZoom + 1, MAX_ZOOM), { duration: 400 })}
            className="text-white hover:text-[#f9b17a] transition-colors p-1"
            title="Zoom In"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          </button>

          <div
            ref={trackRef}
            className="h-28 w-6 flex justify-center py-2 cursor-ns-resize touch-none"
            onPointerDown={handleZoomDragStart}
            onPointerMove={handleZoomDragMove}
            onPointerUp={handleZoomDragEnd}
            onPointerCancel={handleZoomDragEnd}
          >
            <div className="w-1.5 h-full bg-[#676f9d]/40 rounded-full relative pointer-events-none overflow-hidden">
              <div
                className="absolute bottom-0 left-0 w-full bg-[#f9b17a] transition-none"
                style={{ height: `${zoomPercent}%` }}
              />
            </div>
          </div>

          <button
            onClick={() => mapRef.current?.zoomTo(Math.max(mapZoom - 1, MIN_ZOOM), { duration: 400 })}
            className="text-white hover:text-[#f9b17a] transition-colors p-1"
            title="Zoom Out"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          </button>
        </div>

        <Map
          mapLib={import('maplibre-gl')}
          mapStyle={MAP_STYLE}
          initialViewState={{ longitude: 8.5417, latitude: 47.3769, zoom: 10 }}
          onLoad={handleMapLoad}
          onClick={handleMapClick}
          onMouseMove={handleMouseMove}
          style={{ width: '100%', height: '100%' }}
          attributionControl={false}
          maxPitch={0}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          doubleClickZoom={true}
        >
          {mapLoaded && visibleMainGraphs.length > 0 && (
            <MapKnowledgeGraph map={mapRef.current} graphs={visibleMainGraphs} skipTargets />
          )}

          {mapLoaded && pins.map((pin) => {
            const dotPx = Math.round(12 + (pin.probability / 100) * 24);
            const isHovered = hoveredPin === pin.id;
            const isActive = activePinId === pin.id;
            const isOtherPinFocused = isFocusMode && !isActive;

            const pinColor = isActive || isHovered ? 'var(--brand-accent, #f9b17a)' : 'var(--brand-navy, #2d3250)';
            const markerOpacity = isOtherPinFocused ? 0.3 : 1;

            const targetNode = enrichedGraphs?.[pin.id]?.nodes.find((n) => n.isTarget);
            const popupPin: CityPin = {
              ...pin,
              imageUrl: targetNode?.imageUrl || pin.imageUrl,
              description: targetNode?.description || pin.description,
            };

            return (
              <Marker
                key={pin.id}
                longitude={pin.lng}
                latitude={pin.lat}
                anchor="center"
                style={{ zIndex: isActive || isHovered ? 50 : 1 }}
              >
                <div
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
                    position: 'relative', cursor: 'pointer',
                    opacity: markerOpacity,
                    transition: 'all 0.3s ease-out'
                  }}
                  onMouseEnter={() => setHoveredPin(pin.id)}
                  onMouseLeave={() => setHoveredPin(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.ctrlKey || e.metaKey) {
                      if (pin.wikiUrl) {
                        const qid = pin.wikiUrl.split('/').pop();
                        window.open(`https://www.wikidata.org/wiki/${qid}`, '_blank');
                      }
                    } else {
                      onPinClick(pin);
                    }
                  }}
                >
                  {isHovered && !isActive && <PinPopup pin={popupPin} />}

                  <div style={{ position: 'relative', width: dotPx, height: dotPx, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    <div
                      style={{
                        position: 'absolute', width: '100%', height: '100%', borderRadius: '50%',
                        background: pinColor,
                        animation: isActive ? 'radar-pulse 2s infinite cubic-bezier(0.4, 0, 0.2, 1)' : 'none',
                        opacity: isActive ? 1 : 0,
                      }}
                    />
                    <div
                      style={{
                        position: 'relative', width: isHovered ? dotPx * 1.15 : dotPx, height: isHovered ? dotPx * 1.15 : dotPx,
                        borderRadius: '50%', background: pinColor, border: `3px solid var(--brand-white, #ffffff)`,
                        boxShadow: `0 0 12px ${pinColor}aa`, transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)', zIndex: 2,
                      }}
                    />
                  </div>
                </div>
              </Marker>
            );
          })}

          {mapLoaded && lensConfigs.map((cfg) => {
            const isLensVisible = (activePinId === cfg.pinId) || (!isFocusMode && hoveredPin === cfg.pinId);
            let targetOpacity = 0;
            if (isLensVisible) {
              targetOpacity = Math.max(0, Math.min(1, (cfg.zoom - mapZoom) / LENS_FADE_RANGE));
            }

            if (targetOpacity < 0.01) return null;

            const pin = pins.find(p => p.id === cfg.pinId);
            if (!pin) return null;

            return (
              <Marker key={`lens-wrapper-${cfg.pinId}`} longitude={cfg.centerLng} latitude={cfg.centerLat} anchor="center" style={{ zIndex: 15 }}>
                <div style={{ opacity: targetOpacity, transition: 'opacity 0.25s ease-out', pointerEvents: 'none' }}>
                  <GraphLens
                    centerLat={cfg.centerLat} centerLng={cfg.centerLng}
                    diameter={LENS_DIAMETER_PX} zoom={cfg.zoom}
                    graph={cfg.graph} cityName={pin.name} probability={pin.probability}
                    onSelect={() => onPinClick(pin)}
                  />
                </div>
              </Marker>
            );
          })}
        </Map>
      </div>
    </>
  );
}