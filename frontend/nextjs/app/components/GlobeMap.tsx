'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Map as MaplibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import MapKnowledgeGraph, { EnrichedGraph } from './MapKnowledgeGraph';
import GraphLens from './GraphLens';

const Map    = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Map),    { ssr: false });
const Marker = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Marker), { ssr: false });

export type CityPin = {
  id: number;
  name: string;
  lat: number;
  lng: number;
  probability: number;
  label: string;
  description: string;
  imageUrl: string;
  wikiUrl: string;
  summary: string;
  graph: string;
};

interface GlobeMapProps {
  pins: CityPin[];
  activePinId: number | null;
  onPinClick: (pin: CityPin) => void;
  onMapClick: () => void;
  // Per-pin-id enriched subgraph (nodes carry real lat/lng from Wikidata).
  enrichedGraphs?: Record<number, EnrichedGraph>;
}

const LENS_DIAMETER_PX = 264;
// Fraction of the lens diameter the graph content fills; the rest is
// padding inside the circle.
const LENS_CONTENT_FRACTION = 0.333;
// MapLibre's default tile size; used in the Mercator pixel-per-km math.
const MAPLIBRE_TILE_SIZE = 512;
// Zoom delta below which a lens starts to fade out (when main-map zoom is
// within this many levels of the lens's own inner zoom, the lens fades).
const LENS_FADE_RANGE = 1.0;

// Computes the lens inner zoom so that the farthest node from the subgraph's
// centroid (maxDistKm) fits within LENS_CONTENT_FRACTION * diameter pixels.
function lensInnerZoom(maxDistKm: number, centerLat: number, diameterPx: number): number {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  // px-per-km at zoom z (Mercator, tile size T): T * 2^z / (40075 * cosLat)
  // Solve for z such that maxDistKm * pxPerKm = LENS_CONTENT_FRACTION * D.
  const safeDist = Math.max(maxDistKm, 0.05);
  const z = Math.log2(
    (LENS_CONTENT_FRACTION * diameterPx * 40075 * cosLat) / (MAPLIBRE_TILE_SIZE * safeDist),
  );
  return Math.min(16, Math.max(2, z));
}

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

const MIN_ZOOM = 1.5;

function PinPopup({ pin }: { pin: CityPin }) {
  return (
    <div
      style={{
        position: 'absolute', bottom: 'calc(100% + 20px)', left: '50%', transform: 'translateX(-50%)',
        width: '240px', background: '#ffffff', border: `1px solid #676f9d`,
        borderRadius: '12px', overflow: 'hidden', pointerEvents: 'none', zIndex: 1000,
        boxShadow: '0 12px 40px rgba(45, 50, 80, 0.15)',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={pin.imageUrl} alt={pin.name}
        style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }}
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
      />
      <div style={{ padding: '14px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f9b17a', flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#2d3250', letterSpacing: '0.01em' }}>
            {pin.name}
          </p>
        </div>
        <p style={{ margin: 0, fontSize: '12px', lineHeight: '1.45', color: '#676f9d' }}>
          {pin.description}
        </p>
      </div>
      <div style={{
        position: 'absolute', bottom: '-8px', left: '50%', transform: 'translateX(-50%)',
        width: 0, height: 0, borderLeft: '8px solid transparent', borderRight: '8px solid transparent',
        borderTop: `8px solid #ffffff`,
      }} />
    </div>
  );
}

export default function GlobeMap({ pins, activePinId, onPinClick, onMapClick, enrichedGraphs }: GlobeMapProps) {
  const mapRef     = useRef<MaplibreMap | null>(null);
  const isFirstFly = useRef(true);
  const [mapLoaded,  setMapLoaded]  = useState(false);
  const [hoveredPin, setHoveredPin] = useState<number | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(2);
  const [, setPanTick] = useState(0);

  const topCity = pins.length > 0 ? [...pins].reduce((best, c) => (c.probability > best.probability ? c : best)) : null;

  // Per-subgraph centroid, bounds, and inner lens zoom.
  const lensConfigs = useMemo(() => {
    if (!enrichedGraphs) {
      return [] as {
        pinId: number;
        graph: EnrichedGraph;
        centerLat: number;
        centerLng: number;
        zoom: number;
        bounds: [[number, number], [number, number]];
      }[];
    }
    return Object.entries(enrichedGraphs)
      .map(([pinIdStr, graph]) => {
        if (graph.nodes.length === 0) return null;
        const pinId = Number(pinIdStr);
        const lats = graph.nodes.map((n) => n.lat);
        const lngs = graph.nodes.map((n) => n.lng);
        const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
        const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
        const maxDist = Math.max(
          ...graph.nodes.map((n) => haversineKm(centerLat, centerLng, n.lat, n.lng)),
          0.05,
        );
        const innerZoom = lensInnerZoom(maxDist, centerLat, LENS_DIAMETER_PX);
        const bounds: [[number, number], [number, number]] = [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ];
        return { pinId, graph, centerLat, centerLng, zoom: innerZoom, bounds };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [enrichedGraphs]);

  const allGraphs = useMemo(() => lensConfigs.map((c) => c.graph), [lensConfigs]);

  // Initial flight: fit all pins with enough padding that each lens stays
  // inside the viewport.
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !topCity) return;
    if (!isFirstFly.current) return;
    if (pins.length === 1) {
      mapRef.current.flyTo({
        center: [topCity.lng, topCity.lat],
        zoom: 6,
        duration: 2000,
        essential: true,
      });
    } else {
      const lngs = pins.map((p) => p.lng);
      const lats = pins.map((p) => p.lat);
      mapRef.current.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        {
          padding: LENS_DIAMETER_PX / 2 + 40,
          duration: 2000,
          essential: true,
        },
      );
    }
    isFirstFly.current = false;
  }, [mapLoaded, pins, topCity]);

  // When a candidate is selected, fit that subgraph's bounds with a margin.
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || isFirstFly.current || !activePinId) return;
    const cfg = lensConfigs.find((c) => c.pinId === activePinId);
    if (cfg && cfg.graph.nodes.length > 1) {
      mapRef.current.fitBounds(cfg.bounds, {
        padding: 80,
        duration: 1500,
        essential: true,
        maxZoom: 16,
      });
    } else {
      const pin = pins.find((p) => p.id === activePinId);
      if (pin) {
        mapRef.current.flyTo({
          center: [pin.lng, pin.lat],
          zoom: 10,
          duration: 1500,
          essential: true,
        });
      }
    }
  }, [activePinId, mapLoaded, pins, lensConfigs]);

  const handleMapLoad = useCallback((evt: { target: MaplibreMap }) => {
    mapRef.current = evt.target;
    setMapLoaded(true);
    setMapZoom(evt.target.getZoom());
  }, []);

  // Track main-map pan/zoom so lens positions and fade opacity stay in sync.
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    const m = mapRef.current;
    const onMove = () => setPanTick((t) => t + 1);
    const onZoom = () => {
      setMapZoom(m.getZoom());
      setPanTick((t) => t + 1);
    };
    m.on('move', onMove);
    m.on('zoom', onZoom);
    return () => {
      m.off('move', onMove);
      m.off('zoom', onZoom);
    };
  }, [mapLoaded]);

  if (!topCity) return null;

  return (
    <>
      <style>{`
        @keyframes radar-pulse {
          0% { transform: scale(1); opacity: 0.8; }
          70% { transform: scale(2.5); opacity: 0; }
          100% { transform: scale(2.5); opacity: 0; }
        }
      `}</style>
      <div className="w-full h-full bg-[#ffffff]" style={{ position: 'relative' }}>
        <Map
          mapLib={import('maplibre-gl')}
          mapStyle={MAP_STYLE}
          // Start zoomed in on Zurich; the effect above animates to the
          // candidate framing once pins are ready.
          initialViewState={{ longitude: 8.5417, latitude: 47.3769, zoom: 10 }}
          onLoad={handleMapLoad}
          onClick={onMapClick} // Clicking the map background triggers the deselection
          style={{ width: '100%', height: '100%' }}
          attributionControl={false}
          maxPitch={0}
          minZoom={MIN_ZOOM}
        >
          {mapLoaded && pins.map((pin) => {
            const dotPx = Math.round(12 + (pin.probability / 100) * 24);
            const isHovered = hoveredPin === pin.id;
            const isActive = activePinId === pin.id;

            const pinColor = isActive ? '#f9b17a' : '#2d3250';

            // Prefer the enriched Wikidata image/description for the popup.
            const targetNode = enrichedGraphs?.[pin.id]?.nodes.find((n) => n.isTarget);
            const popupPin: CityPin = {
              ...pin,
              imageUrl: targetNode?.imageUrl || pin.imageUrl,
              description: targetNode?.description || pin.description,
            };

            return (
              <Marker key={pin.id} longitude={pin.lng} latitude={pin.lat} anchor="center" style={{ zIndex: isActive ? 50 : 1 }}>
                <div
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
                    pointerEvents: 'auto', position: 'relative', cursor: 'pointer',
                  }}
                  onMouseEnter={() => setHoveredPin(pin.id)}
                  onMouseLeave={() => setHoveredPin(null)}
                  onClick={(e) => {
                    e.stopPropagation(); // Prevents the Map background click from firing
                    onPinClick(pin);
                    // Match graph-node behaviour: open the Wikidata page.
                    if (pin.wikiUrl) {
                      const qid = pin.wikiUrl.split('/').pop();
                      window.open(`https://www.wikidata.org/wiki/${qid}`, '_blank');
                    }
                  }}
                >
                  {(isHovered || isActive) && <PinPopup pin={popupPin} />}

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
                        borderRadius: '50%', background: pinColor, border: `3px solid #ffffff`,
                        boxShadow: `0 0 12px ${pinColor}aa`, transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)', zIndex: 2,
                      }}
                    />
                  </div>
                </div>
              </Marker>
            );
          })}
        </Map>

        {/* Graph nodes/edges on the main map. Target nodes skipped — the
            Marker pins represent them. */}
        {mapLoaded && allGraphs.length > 0 && (
          <MapKnowledgeGraph
            map={mapRef.current}
            graphs={allGraphs}
            hoveredNodeId={hoveredNodeId}
            setHoveredNodeId={setHoveredNodeId}
            skipTargets
          />
        )}

        {/* One lens per candidate, fading out as the main-map zoom approaches
            the lens's own inner zoom. */}
        {mapLoaded && mapRef.current && lensConfigs.map((cfg) => {
          const opacity = Math.max(
            0,
            Math.min(1, (cfg.zoom - mapZoom) / LENS_FADE_RANGE),
          );
          if (opacity < 0.01) return null;
          const screen = mapRef.current!.project([cfg.centerLng, cfg.centerLat]);
          return (
            <GraphLens
              key={cfg.pinId}
              centerLat={cfg.centerLat}
              centerLng={cfg.centerLng}
              screenX={screen.x}
              screenY={screen.y}
              diameter={LENS_DIAMETER_PX}
              zoom={cfg.zoom}
              graph={cfg.graph}
              hoveredNodeId={hoveredNodeId}
              setHoveredNodeId={setHoveredNodeId}
              opacity={opacity}
            />
          );
        })}
      </div>
    </>
  );
}