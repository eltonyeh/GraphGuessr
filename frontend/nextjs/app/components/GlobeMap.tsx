'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Map as MaplibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const Map    = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Map),    { ssr: false });
const Marker = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Marker), { ssr: false });

type CityPin = {
  name: string;
  lat: number;
  lng: number;
  probability: number;
  label: string;
  description: string;
  imageUrl: string;
  wikiUrl: string;
};

const EXAMPLES = {
  global: {
    label: 'Global',
    pins: [
      {
        name: 'London', lat: 51.5074, lng: -0.1278, probability: 48, label: 'London (48%)',
        description: 'Capital and largest city of England and the United Kingdom',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/London_Big_Ben_Phone_box.jpg?width=400',
        wikiUrl: 'https://en.wikipedia.org/wiki/London'
      },
      {
        name: 'Tokyo', lat: 35.6762, lng: 139.6503, probability: 31, label: 'Tokyo (31%)',
        description: 'Capital and most populous city of Japan',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Skyscrapers_of_Shinjuku_2009_January.jpg?width=400',
        wikiUrl: 'https://en.wikipedia.org/wiki/Tokyo'
      },
      {
        name: 'New Delhi', lat: 28.6139, lng: 77.209, probability: 19, label: 'New Delhi (19%)',
        description: 'Capital territory and seat of government of India',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/India_Gate_in_New_Delhi_03-2016.jpg?width=400',
        wikiUrl: 'https://en.wikipedia.org/wiki/New_Delhi'
      },
    ] as CityPin[],
  },
  swiss: {
    label: 'Switzerland',
    pins: [
      {
        name: 'Zürich', lat: 47.3769, lng: 8.5417, probability: 52, label: 'Zürich (52%)',
        description: 'Largest city of Switzerland and capital of the canton of Zürich',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/City_of_Z%C3%BCrich.jpg?width=400',
        wikiUrl: 'https://www.wikidata.org/wiki/Q72'
      },
      {
        name: 'Basel', lat: 47.5596, lng: 7.5886, probability: 28, label: 'Basel (28%)',
        description: 'City on the Rhine in north-western Switzerland',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Basel_skyline.jpg?width=400',
        wikiUrl: 'https://www.wikidata.org/wiki/Q78'
      },
      {
        name: 'Lucerne', lat: 47.0502, lng: 8.3093, probability: 15, label: 'Lucerne (15%)',
        description: 'City in central Switzerland on Lake Lucerne',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Luzern_asv2022-10_Kapellbr%C3%BCcke_img1.jpg?width=400',
        wikiUrl: 'https://www.wikidata.org/wiki/Q42036'
      },
    ] as CityPin[],
  },
} as const;

type ExampleKey = keyof typeof EXAMPLES;
type ThemeKey = 'light' | 'dark';

const MAP_STYLES = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark:  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
};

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

function PinPopup({ pin, theme }: { pin: CityPin, theme: ThemeKey }) {
  const isDark = theme === 'dark';
  return (
    <div
      style={{
        position:       'absolute',
        bottom:         'calc(100% + 20px)',
        left:           '50%',
        transform:      'translateX(-50%)',
        width:          '240px',
        background:     isDark ? '#2D336B' : '#FFF2F2',
        border:         `1px solid ${isDark ? '#7886C7' : '#A9B5DF'}`,
        borderRadius:   '12px',
        overflow:       'hidden',
        pointerEvents:  'none',
        zIndex:         1000,
        boxShadow:      isDark ? '0 12px 40px rgba(0,0,0,0.8)' : '0 12px 40px rgba(45, 51, 107, 0.25)',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={pin.imageUrl}
        alt={pin.name}
        style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }}
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
      />
      <div style={{ padding: '12px' }}>
        <p style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: isDark ? '#FFF2F2' : '#2D336B', letterSpacing: '0.01em' }}>
          {pin.name}
        </p>
        <p style={{ margin: '6px 0 0', fontSize: '12px', lineHeight: '1.45', color: isDark ? '#A9B5DF' : '#7886C7' }}>
          {pin.description}
        </p>
      </div>
      <div style={{
        position:    'absolute',
        bottom:      '-8px',
        left:        '50%',
        transform:   'translateX(-50%)',
        width:       0,
        height:      0,
        borderLeft:  '8px solid transparent',
        borderRight: '8px solid transparent',
        borderTop:   `8px solid ${isDark ? '#2D336B' : '#FFF2F2'}`,
      }} />
    </div>
  );
}

export default function GlobeMap() {
  const mapRef     = useRef<MaplibreMap | null>(null);
  const isFirstFly = useRef(true);

  const [example,    setExample]    = useState<ExampleKey>('global');
  const [theme,      setTheme]      = useState<ThemeKey>('dark');
  const [mapLoaded,  setMapLoaded]  = useState(false);
  const [hoveredPin, setHoveredPin] = useState<string | null>(null);

  const pins      = EXAMPLES[example].pins;
  const topCity   = [...pins].reduce((best, c) => (c.probability > best.probability ? c : best));
  const maxDist   = Math.max(...pins.map((c) => haversineKm(topCity.lat, topCity.lng, c.lat, c.lng)));
  const targetZoom = zoomForSpread(maxDist, topCity.lat);

  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    const duration = isFirstFly.current ? 2000 : 1500;
    isFirstFly.current = false;
    mapRef.current.flyTo({ center: [topCity.lng, topCity.lat], zoom: targetZoom, duration, essential: true });
  }, [example, mapLoaded]);

  const handleMapLoad = useCallback((evt: { target: MaplibreMap }) => {
    mapRef.current = evt.target;
    setMapLoaded(true);
  }, []);

  return (
    <>
      <style>{`
        @keyframes radar-pulse {
          0% { transform: scale(1); opacity: 0.8; }
          70% { transform: scale(2.5); opacity: 0; }
          100% { transform: scale(2.5); opacity: 0; }
        }
      `}</style>

      <div className="relative w-full h-full" style={{ backgroundColor: theme === 'dark' ? '#060614' : '#F5F5F5' }}>

        {/* Top Left: Dataset Toggle */}
        <div className="absolute top-4 left-4 z-10 flex rounded-full p-1" style={{ background: theme === 'dark' ? 'rgba(45, 51, 107, 0.8)' : 'rgba(255, 242, 242, 0.9)', backdropFilter: 'blur(8px)', border: `1px solid ${theme === 'dark' ? '#7886C7' : '#A9B5DF'}` }}>
          {(Object.keys(EXAMPLES) as ExampleKey[]).map((key) => (
            <button
              key={key}
              onClick={() => setExample(key)}
              className="px-4 py-1.5 rounded-full text-sm font-semibold transition-all"
              style={
                example === key
                  ? { background: theme === 'dark' ? '#A9B5DF' : '#2D336B', color: theme === 'dark' ? '#2D336B' : '#FFF2F2' }
                  : { color: theme === 'dark' ? '#A9B5DF' : '#7886C7', background: 'transparent' }
              }
            >
              {EXAMPLES[key].label}
            </button>
          ))}
        </div>

        {/* Top Right: Theme Toggle */}
        <div className="absolute top-4 right-4 z-10">
          <button
            onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
            className="px-4 py-2 rounded-full text-sm font-semibold transition-all shadow-md"
            style={{
              background: theme === 'dark' ? '#2D336B' : '#FFF2F2',
              color: theme === 'dark' ? '#FFF2F2' : '#2D336B',
              border: `1px solid ${theme === 'dark' ? '#7886C7' : '#A9B5DF'}`
            }}
          >
            {theme === 'dark' ? '☀️ Light Map' : '🌙 Dark Map'}
          </button>
        </div>

        <Map
          key={theme}
          mapLib={import('maplibre-gl')}
          mapStyle={MAP_STYLES[theme]}
          initialViewState={{ longitude: topCity.lng, latitude: topCity.lat, zoom: targetZoom }}
          onLoad={handleMapLoad}
          style={{ width: '100%', height: '100%' }}
          attributionControl={false}
          maxPitch={0}
          minZoom={MIN_ZOOM}
        >
          {mapLoaded && pins.map((pin) => {
            // Scale logic: base size is 12px, grows up to 36px based on probability
            const dotPx = Math.round(12 + (pin.probability / 100) * 24);
            const isHovered = hoveredPin === pin.name;
            const isTopCity = pin.name === topCity.name;

            // Assign brand colors dynamically based on theme and probability
            const primaryColor = theme === 'dark' ? '#A9B5DF' : '#2D336B';
            const secondaryColor = theme === 'dark' ? '#7886C7' : '#7886C7';
            const ringColor = isTopCity ? primaryColor : secondaryColor;

            return (
              <Marker key={pin.name} longitude={pin.lng} latitude={pin.lat} anchor="center">
                <div
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
                    pointerEvents: 'auto', position: 'relative', cursor: 'pointer',
                  }}
                  onMouseEnter={() => setHoveredPin(pin.name)}
                  onMouseLeave={() => setHoveredPin(null)}
                  onClick={() => window.open(pin.wikiUrl, '_blank')}
                >
                  {isHovered && <PinPopup pin={pin} theme={theme} />}

                  <div style={{ position: 'relative', width: dotPx, height: dotPx, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    {/* Animated Pulse Ring (Stronger for the highest probability city) */}
                    <div
                      style={{
                        position: 'absolute',
                        width: '100%', height: '100%',
                        borderRadius: '50%',
                        background: ringColor,
                        animation: isTopCity ? 'radar-pulse 2s infinite cubic-bezier(0.4, 0, 0.2, 1)' : 'none',
                        opacity: isTopCity ? 1 : 0,
                      }}
                    />

                    {/* Solid Inner Dot */}
                    <div
                      style={{
                        position: 'relative',
                        width: isHovered ? dotPx * 1.15 : dotPx,
                        height: isHovered ? dotPx * 1.15 : dotPx,
                        borderRadius: '50%',
                        background: ringColor,
                        border: `3px solid ${theme === 'dark' ? '#FFF2F2' : '#FFF2F2'}`,
                        boxShadow: `0 0 12px ${ringColor}`,
                        transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
                        zIndex: 2,
                      }}
                    />
                  </div>

                  <span
                    style={{
                      fontSize: '13px', fontWeight: 800, color: theme === 'dark' ? '#FFF2F2' : '#2D336B',
                      textShadow: theme === 'dark' ? '0 2px 6px rgba(0,0,0,0.8)' : '0 1px 3px rgba(255,255,255,0.9)',
                      whiteSpace: 'nowrap', letterSpacing: '0.03em',
                      opacity: isHovered ? 1 : 0.8,
                    }}
                  >
                    {pin.label}
                  </span>
                </div>
              </Marker>
            );
          })}
        </Map>
      </div>
    </>
  );
}