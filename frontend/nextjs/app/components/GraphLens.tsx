'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Map as MaplibreMap } from 'maplibre-gl';
import MapKnowledgeGraph, { EnrichedGraph } from './MapKnowledgeGraph';

const Map = dynamic(() => import('react-map-gl/maplibre').then((m) => m.Map), { ssr: false });

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

interface Props {
  centerLat: number;
  centerLng: number;
  diameter: number;
  zoom: number;
  graph: EnrichedGraph;
  cityName: string;
  probability: number;
  onSelect: () => void;
}

export default function GraphLens({
  centerLat, centerLng, diameter, zoom, graph, cityName, probability, onSelect
}: Props) {
  const [lensMap, setLensMap] = useState<MaplibreMap | null>(null);

  const handleLoad = useCallback((evt: { target: MaplibreMap }) => {
    setLensMap(evt.target);
  }, []);

  const radius = diameter / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDasharray = `${(probability / 100) * circumference} ${circumference}`;

  return (
    <div style={{ width: diameter, height: diameter, position: 'relative' }}>

      <svg style={{ position: 'absolute', inset: -4, width: diameter + 8, height: diameter + 8, pointerEvents: 'none', zIndex: 10 }}>
        <circle cx={radius + 4} cy={radius + 4} r={radius} fill="none" stroke="#2d3250" strokeWidth="8" />
        <circle
          cx={radius + 4} cy={radius + 4} r={radius}
          fill="none" stroke="#f9b17a" strokeWidth="4" strokeDasharray={strokeDasharray} strokeLinecap="round"
          transform={`rotate(-90 ${radius + 4} ${radius + 4})`}
        />
      </svg>

      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', boxShadow: '0 8px 28px rgba(45, 50, 80, 0.35)', background: '#ffffff', pointerEvents: 'none' }}>
        <Map
          mapLib={import('maplibre-gl')}
          mapStyle={MAP_STYLE}
          initialViewState={{ longitude: centerLng, latitude: centerLat, zoom }}
          onLoad={handleLoad}
          style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
          attributionControl={false}
          interactive={false}
        />
      </div>

      <MapKnowledgeGraph map={lensMap} graphs={[graph]} skipTargets={false} onTargetClick={onSelect} />

      <div
        className="absolute bottom-[-16px] left-1/2 -translate-x-1/2 bg-[#2d3250] text-[#ffffff] px-4 py-1.5 rounded-full text-xs font-bold shadow-[0_4px_14px_rgba(45,50,80,0.4)] border border-[#676f9d]/40 flex items-center gap-2 whitespace-nowrap z-30 transition-transform hover:scale-105"
        style={{ pointerEvents: 'auto', cursor: 'pointer' }}
        onClick={(e) => { e.stopPropagation(); onSelect(); }}
      >
        <span>{cityName}</span>
        <span className="text-[#f9b17a]">{probability}%</span>
      </div>

    </div>
  );
}