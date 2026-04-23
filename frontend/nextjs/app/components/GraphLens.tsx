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
  screenX: number;
  screenY: number;
  diameter: number;
  zoom: number;
  graph: EnrichedGraph;
  hoveredNodeId: string | null;
  setHoveredNodeId: (id: string | null) => void;
  opacity: number;
}

export default function GraphLens({
  centerLat,
  centerLng,
  screenX,
  screenY,
  diameter,
  zoom,
  graph,
  hoveredNodeId,
  setHoveredNodeId,
  opacity,
}: Props) {
  const [lensMap, setLensMap] = useState<MaplibreMap | null>(null);

  const handleLoad = useCallback((evt: { target: MaplibreMap }) => {
    setLensMap(evt.target);
  }, []);

  return (
    <div
      style={{
        position: 'absolute',
        left: screenX - diameter / 2,
        top: screenY - diameter / 2,
        width: diameter,
        height: diameter,
        // pointer-events: none lets wheel/pan pass through to the main map;
        // SVG node groups re-enable events with pointer-events: auto.
        pointerEvents: 'none',
        overflow: 'visible',
        zIndex: 15,
        opacity,
        transition: 'opacity 0.25s ease-out',
      }}
    >
      {/* Circle-clipped inner map. The SVG overlay and popup sit outside
          the clip so popups can extend past the circle. */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          overflow: 'hidden',
          border: '4px solid #2d3250',
          boxShadow: '0 8px 28px rgba(45, 50, 80, 0.35)',
          background: '#ffffff',
          pointerEvents: 'none',
        }}
      >
        <Map
          mapLib={import('maplibre-gl')}
          mapStyle={MAP_STYLE}
          initialViewState={{ longitude: centerLng, latitude: centerLat, zoom }}
          onLoad={handleLoad}
          style={{ width: '100%', height: '100%' }}
          attributionControl={false}
          interactive={false}
        />
      </div>

      <MapKnowledgeGraph
        map={lensMap}
        graphs={[graph]}
        hoveredNodeId={hoveredNodeId}
        setHoveredNodeId={setHoveredNodeId}
        skipTargets={false}
      />
    </div>
  );
}
