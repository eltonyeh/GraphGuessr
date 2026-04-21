'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Map as MaplibreMap, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const Map    = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Map),    { ssr: false });
const Marker = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Marker), { ssr: false });

type CityPin = {
  name: string;
  lat: number;
  lng: number;
  probability: number;
  color: string;
  label: string;
  description: string;
  imageUrl: string;
};

const EXAMPLES = {
  global: {
    label: 'Global',
    pins: [
      {
        name: 'London', lat: 51.5074, lng: -0.1278, probability: 48,
        color: '#FFD700', label: 'London (48%)',
        description: 'Capital and largest city of England and the United Kingdom',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/London_Big_Ben_Phone_box.jpg?width=400',
      },
      {
        name: 'Tokyo', lat: 35.6762, lng: 139.6503, probability: 31,
        color: '#60A5FA', label: 'Tokyo (31%)',
        description: 'Capital and most populous city of Japan',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Skyscrapers_of_Shinjuku_2009_January.jpg?width=400',
      },
      {
        name: 'New Delhi', lat: 28.6139, lng: 77.209, probability: 19,
        color: '#34D399', label: 'New Delhi (19%)',
        description: 'Capital territory and seat of government of India',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/India_Gate_in_New_Delhi_03-2016.jpg?width=400',
      },
    ] as CityPin[],
  },
  swiss: {
    label: 'Switzerland',
    pins: [
      {
        name: 'Zürich', lat: 47.3769, lng: 8.5417, probability: 52,
        color: '#FFD700', label: 'Zürich (52%)',
        description: 'Largest city of Switzerland and capital of the canton of Zürich',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/City_of_Z%C3%BCrich.jpg?width=400',
      },
      {
        name: 'Basel', lat: 47.5596, lng: 7.5886, probability: 28,
        color: '#60A5FA', label: 'Basel (28%)',
        description: 'City on the Rhine in north-western Switzerland',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Basel_skyline.jpg?width=400',
      },
      {
        name: 'Lucerne', lat: 47.0502, lng: 8.3093, probability: 15,
        color: '#34D399', label: 'Lucerne (15%)',
        description: 'City in central Switzerland on Lake Lucerne',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Luzern_asv2022-10_Kapellbr%C3%BCcke_img1.jpg?width=400',
      },
    ] as CityPin[],
  },
} as const;

type ExampleKey = keyof typeof EXAMPLES;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

const MIN_ZOOM = 1.5;
function zoomForSpread(maxDistKm: number, centerLat: number): number {
  if (maxDistKm < 1) return 12;
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const zoom = Math.log2((40075 * cosLat) / (maxDistKm * 4));
  return Math.max(MIN_ZOOM, Math.min(12, zoom));
}

const MAP_STYLE = {
  version: 8 as const,
  projection: { type: 'globe' },
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    osm: {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
      maxzoom: 19,
    },
  },
  layers: [
    { id: 'osm-tiles', type: 'raster' as const, source: 'osm', minzoom: 0, maxzoom: 22 },
  ],
  fog: {
    color: 'rgb(4, 4, 20)',
    'high-color': 'rgb(10, 10, 40)',
    'horizon-blend': 0.04,
    'space-color': 'rgb(2, 2, 8)',
    'star-intensity': 0.0,
  },
};

function PinPopup({ pin }: { pin: CityPin }) {
  return (
    <div
      style={{
        position:       'absolute',
        bottom:         'calc(100% + 10px)',
        left:           '50%',
        transform:      'translateX(-50%)',
        width:          '220px',
        background:     'rgba(8, 8, 28, 0.92)',
        backdropFilter: 'blur(12px)',
        border:         '1px solid rgba(255,255,255,0.12)',
        borderRadius:   '12px',
        overflow:       'hidden',
        pointerEvents:  'none',
        zIndex:         1000,
        boxShadow:      '0 8px 32px rgba(0,0,0,0.6)',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={pin.imageUrl}
        alt={pin.name}
        style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }}
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
      />
      <div style={{ padding: '10px 12px 12px' }}>
        <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: pin.color, letterSpacing: '0.01em' }}>
          {pin.name}
        </p>
        <p style={{ margin: '4px 0 0', fontSize: '11px', lineHeight: '1.45', color: 'rgba(200, 210, 240, 0.75)' }}>
          {pin.description}
        </p>
      </div>
      <div style={{
        position:    'absolute',
        bottom:      '-7px',
        left:        '50%',
        transform:   'translateX(-50%)',
        width:       0,
        height:      0,
        borderLeft:  '7px solid transparent',
        borderRight: '7px solid transparent',
        borderTop:   '7px solid rgba(255,255,255,0.12)',
      }} />
    </div>
  );
}

export default function GlobeMap() {
  const mapRef     = useRef<MaplibreMap | null>(null);
  const isFirstFly = useRef(true);

  const [example,    setExample]    = useState<ExampleKey>('global');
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
  }, [example, mapLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleMapLoad = useCallback((evt: { target: MaplibreMap }) => {
    mapRef.current = evt.target;
    evt.target.getCanvas().style.mixBlendMode = 'lighten';
    setMapLoaded(true);
  }, []);

  return (
    <div
      className="relative w-full h-full"
      style={{
        backgroundColor:    '#060614',
        backgroundImage:    'url(//unpkg.com/three-globe/example/img/night-sky.png)',
        backgroundSize:     'cover',
        backgroundPosition: 'center',
      }}
    >
      <div
        className="absolute top-4 left-4 z-10 flex rounded-full p-0.5"
        style={{ background: 'rgba(255,255,255,0.08)', backdropFilter: 'blur(6px)' }}
      >
        {(Object.keys(EXAMPLES) as ExampleKey[]).map((key) => (
          <button
            key={key}
            onClick={() => setExample(key)}
            className="px-3 py-1 rounded-full text-xs font-medium transition-all"
            style={
              example === key
                ? { background: 'rgba(255,255,255,0.90)', color: '#0b0b1f' }
                : { color: 'rgba(255,255,255,0.45)' }
            }
          >
            {EXAMPLES[key].label}
          </button>
        ))}
      </div>

      <Map
        mapLib={import('maplibre-gl')}
        mapStyle={MAP_STYLE as unknown as StyleSpecification}
        initialViewState={{ longitude: topCity.lng, latitude: topCity.lat, zoom: targetZoom }}
        onLoad={handleMapLoad}
        style={{ width: '100%', height: '100%' }}
        attributionControl={false}
        maxPitch={0}
        minZoom={MIN_ZOOM}
      >
        {mapLoaded && pins.map((pin) => {
          const dotPx    = Math.round(18 + (pin.probability / 100) * 24);
          const isHovered = hoveredPin === pin.name;

          return (
            <Marker key={pin.name} longitude={pin.lng} latitude={pin.lat} anchor="center">
              <div
                style={{
                  display:       'flex',
                  flexDirection: 'column',
                  alignItems:    'center',
                  gap:           '4px',
                  pointerEvents: 'auto',
                  position:      'relative',
                  cursor:        'default',
                }}
                onMouseEnter={() => setHoveredPin(pin.name)}
                onMouseLeave={() => setHoveredPin(null)}
              >
                {isHovered && <PinPopup pin={pin} />}
                <div
                  style={{
                    width:        dotPx,
                    height:       dotPx,
                    borderRadius: '50%',
                    background:   pin.color,
                    boxShadow:    `0 0 ${dotPx * 0.6}px ${pin.color}88`,
                    border:       `2px solid rgba(255,255,255,${isHovered ? 1 : 0.6})`,
                    transition:   'border-color 0.15s',
                  }}
                />
                <span
                  style={{
                    fontSize:      '14px',
                    fontWeight:    700,
                    color:         pin.color,
                    textShadow:    '0 1px 4px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.85)',
                    whiteSpace:    'nowrap',
                    letterSpacing: '0.02em',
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
  );
}
