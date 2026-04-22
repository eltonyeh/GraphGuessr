'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Map as MaplibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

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
function zoomForSpread(maxDistKm: number, centerLat: number): number {
  if (maxDistKm < 1) return 12;
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const zoom = Math.log2((40075 * cosLat) / (maxDistKm * 4));
  return Math.max(MIN_ZOOM, Math.min(12, zoom));
}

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

export default function GlobeMap({ pins, activePinId, onPinClick, onMapClick }: GlobeMapProps) {
  const mapRef     = useRef<MaplibreMap | null>(null);
  const isFirstFly = useRef(true);
  const [mapLoaded,  setMapLoaded]  = useState(false);
  const [hoveredPin, setHoveredPin] = useState<number | null>(null);

  const topCity = pins.length > 0 ? [...pins].reduce((best, c) => (c.probability > best.probability ? c : best)) : null;

  // Handles the initial flight to fit all pins
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !topCity) return;
    if (isFirstFly.current) {
      const maxDist = Math.max(...pins.map((c) => haversineKm(topCity.lat, topCity.lng, c.lat, c.lng)));
      const targetZoom = zoomForSpread(maxDist, topCity.lat);
      mapRef.current.flyTo({ center: [topCity.lng, topCity.lat], zoom: targetZoom, duration: 2000, essential: true });
      isFirstFly.current = false;
    }
  }, [mapLoaded, pins, topCity]);

  // Handles flying to an active pin when selected via the list
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || isFirstFly.current || !activePinId) return;
    const pin = pins.find(p => p.id === activePinId);
    if (pin) {
      // Zoom level 8 is a great contextual city-level view
      mapRef.current.flyTo({ center: [pin.lng, pin.lat], zoom: 8, duration: 1500, essential: true });
    }
  }, [activePinId, mapLoaded, pins]);

  const handleMapLoad = useCallback((evt: { target: MaplibreMap }) => {
    mapRef.current = evt.target;
    setMapLoaded(true);
  }, []);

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
      <div className="w-full h-full bg-[#ffffff]">
        <Map
          mapLib={import('maplibre-gl')}
          mapStyle={MAP_STYLE}
          initialViewState={{ longitude: topCity.lng, latitude: topCity.lat, zoom: 2 }}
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
                  }}
                >
                  {(isHovered || isActive) && <PinPopup pin={pin} />}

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
      </div>
    </>
  );
}