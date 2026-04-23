'use client';

import { useEffect, useState } from 'react';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { shortestPathsToTarget, GraphEdge } from '../lib/graphPath';

export type EnrichedNode = {
  id: string;
  label: string;
  isTarget?: boolean;
  lat: number;
  lng: number;
  imageUrl?: string;
  description?: string;
};

export type EnrichedGraph = {
  nodes: EnrichedNode[];
  edges: GraphEdge[];
};

interface Props {
  map: MaplibreMap | null;
  graphs: EnrichedGraph[];
  hoveredNodeId: string | null;
  setHoveredNodeId: (id: string | null) => void;
  // When true, target nodes are omitted (main-map Marker shows the pin
  // instead). When false, targets render as orange circles.
  skipTargets?: boolean;
}

function NodePopup({ node, x, y }: { node: EnrichedNode; x: number; y: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y - 24,
        transform: 'translate(-50%, -100%)',
        width: 240,
        background: '#ffffff',
        border: '1px solid #676f9d',
        borderRadius: 12,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 1000,
        boxShadow: '0 12px 40px rgba(45, 50, 80, 0.15)',
      }}
    >
      {node.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={node.imageUrl}
          alt={node.label}
          style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      )}
      <div style={{ padding: '14px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: node.isTarget ? '#f9b17a' : '#676f9d',
              flexShrink: 0,
            }}
          />
          <p
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 800,
              color: '#2d3250',
              letterSpacing: '0.01em',
            }}
          >
            {node.label}
          </p>
        </div>
        {node.description && (
          <p style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: '#676f9d' }}>
            {node.description}
          </p>
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: -8,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 0,
          height: 0,
          borderLeft: '8px solid transparent',
          borderRight: '8px solid transparent',
          borderTop: '8px solid #ffffff',
        }}
      />
    </div>
  );
}

export default function MapKnowledgeGraph({
  map,
  graphs,
  hoveredNodeId,
  setHoveredNodeId,
  skipTargets = false,
}: Props) {
  // Re-render on map move/zoom so projected positions stay in sync.
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!map) return;
    const handler = () => setTick((t) => t + 1);
    map.on('move', handler);
    map.on('zoom', handler);
    return () => {
      map.off('move', handler);
      map.off('zoom', handler);
    };
  }, [map]);

  if (!map) return null;

  // For a hovered node, highlight the union of shortest paths to its
  // subgraph's target.
  let highlightedNodes = new Set<string>();
  let highlightedLinks = new Set<string | number>();
  let hoveredGraphIdx = -1;
  let hoveredNode: EnrichedNode | null = null;
  if (hoveredNodeId) {
    for (let i = 0; i < graphs.length; i++) {
      const found = graphs[i].nodes.find((n) => n.id === hoveredNodeId);
      if (found) {
        hoveredGraphIdx = i;
        hoveredNode = found;
        const target = graphs[i].nodes.find((n) => n.isTarget)?.id || null;
        const r = shortestPathsToTarget(hoveredNodeId, target, graphs[i].edges);
        highlightedNodes = r.nodes;
        highlightedLinks = r.links;
        break;
      }
    }
  }

  // Skip the popup for a hovered target that's being shown via Marker.
  const showPopup = hoveredNode && !(skipTargets && hoveredNode.isTarget);
  const hoveredPos = showPopup && hoveredNode
    ? map.project([hoveredNode.lng, hoveredNode.lat])
    : null;

  return (
    <>
      <svg
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 10,
          overflow: 'visible',
        }}
      >
        {graphs.map((graph, gi) => {
          const nodesById = new Map(graph.nodes.map((n) => [n.id, n]));
          const isHoveredGraph = gi === hoveredGraphIdx;

          return (
            <g key={gi}>
              {graph.edges.map((e) => {
                const a = nodesById.get(e.nodeA);
                const b = nodesById.get(e.nodeB);
                if (!a || !b) return null;
                const pa = map.project([a.lng, a.lat]);
                const pb = map.project([b.lng, b.lat]);
                const isHighlighted = highlightedLinks.has(e.id);
                const isDimmed = isHoveredGraph && !isHighlighted;
                return (
                  <line
                    key={e.id}
                    x1={pa.x}
                    y1={pa.y}
                    x2={pb.x}
                    y2={pb.y}
                    stroke={isHighlighted ? '#f9b17a' : '#676f9d'}
                    strokeWidth={isHighlighted ? 3 : 2}
                    strokeOpacity={isDimmed ? 0.1 : 0.6}
                  />
                );
              })}

              {graph.nodes.map((n) => {
                if (skipTargets && n.isTarget) return null;
                const p = map.project([n.lng, n.lat]);
                const isHighlighted = highlightedNodes.has(n.id);
                const isDimmed = isHoveredGraph && !isHighlighted;
                const r = n.isTarget ? 10 : 6;
                return (
                  <g
                    key={n.id}
                    transform={`translate(${p.x},${p.y})`}
                    style={{
                      pointerEvents: 'auto',
                      cursor: 'pointer',
                      opacity: isDimmed ? 0.25 : 1,
                    }}
                    onMouseEnter={() => setHoveredNodeId(n.id)}
                    onMouseLeave={() => setHoveredNodeId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(
                        `https://www.wikidata.org/wiki/${n.id.replace('wd:', '')}`,
                        '_blank',
                      );
                    }}
                  >
                    <circle
                      r={r}
                      fill={n.isTarget ? '#f9b17a' : '#676f9d'}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                    <text
                      y={r + 10}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={700}
                      paintOrder="stroke"
                      stroke="#ffffff"
                      strokeWidth={3}
                      strokeLinejoin="round"
                      fill="#2d3250"
                      style={{ pointerEvents: 'none' }}
                    >
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>

      {showPopup && hoveredNode && hoveredPos && (
        <NodePopup node={hoveredNode} x={hoveredPos.x} y={hoveredPos.y} />
      )}
    </>
  );
}
