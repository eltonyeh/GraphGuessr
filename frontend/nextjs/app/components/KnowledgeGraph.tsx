'use client';
interface KnowledgeGraphProps {
  graph: string;
}

import { useEffect, useRef } from 'react';
import * as d3 from 'd3';

/** ---------- Types ---------- */

type GraphNode = {
  id: string;
  label: string;
  isTarget?: boolean;
  degree: number;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
};

type GraphLink = {
  id: number;
  nodeA: string;
  nodeB: string;
  source: GraphNode;
  target: GraphNode;
};

type RawGraphData = {
  nodes: {
    id: string;
    label: string;
    isTarget?: boolean;
  }[];
  edges: {
    nodeA: string;
    nodeB: string;
  }[];
};

/** ---------- Component ---------- */

export default function KnowledgeGraph({ graph }: KnowledgeGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = d3.select(containerRef.current);
    container.selectAll('*').remove();

    const width = 800;
    const height = 600;

    const tooltip = container
      .append('div')
      .style('position', 'absolute')
      .style('opacity', 0)
      .style('background', '#fff')
      .style('padding', '8px')
      .style('border-radius', '6px')
      .style('font-size', '12px')
      .style('pointer-events', 'none');
    
      const graphData = JSON.parse(graph) as RawGraphData;
      if (!graphData) return;

    /** ---------- Prepare data ---------- */

    const nodes: GraphNode[] = graphData.nodes.map((d) => ({
      ...d,
      degree: 0,
    }));

    const links: GraphLink[] = graphData.edges.map((d, i) => ({
      id: i,
      nodeA: d.nodeA,
      nodeB: d.nodeB,
      source: d.nodeA as unknown as GraphNode,
      target: d.nodeB as unknown as GraphNode,
    }));

    const targetNode = nodes.find((n) => n.isTarget);
    const targetId = targetNode?.id;

    const wikiCache: Record<string, string> = {};

    /** ---------- Degree ---------- */

    links.forEach((l) => {
      const s = nodes.find((n) => n.id === l.nodeA);
      const t = nodes.find((n) => n.id === l.nodeB);
      if (s) s.degree++;
      if (t) t.degree++;
    });

    const nonTarget = nodes.filter((n) => !n.isTarget);
    const maxDegree = d3.max(nonTarget, (d) => d.degree) || 1;
    const minDegree = d3.min(nonTarget, (d) => d.degree) || 1;

    const radiusScale = d3
      .scaleLinear()
      .domain([minDegree, maxDegree])
      .range([6, 14]);

    /** ---------- SVG ---------- */

    const svg = container
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    /** ---------- Simulation ---------- */

    const simulation = d3
      .forceSimulation<GraphNode>(nodes)
      .force(
        'link',
        d3
          .forceLink<GraphNode, GraphLink>(links)
          .id((d) => d.id)
          .distance(120)
      )
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2));

    /** ---------- Links ---------- */

    const link = svg
      .append('g')
      .attr('stroke', '#aaa')
      .attr('stroke-opacity', 0.6)
      .selectAll<SVGLineElement, GraphLink>('line')
      .data(links)
      .join('line')
      .attr('stroke-width', 2);

    /** ---------- Drag ---------- */

    const drag = d3
      .drag<SVGGElement, GraphNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    /** ---------- Nodes ---------- */

    const node = svg
      .append('g')
      .selectAll<SVGGElement, GraphNode>('g')
      .data(nodes)
      .join('g')
      .call(drag);

    node
      .append('circle')
      .attr('r', (d) => (d.isTarget ? 16 : radiusScale(d.degree)))
      .attr('fill', (d) => (d.isTarget ? '#6A7BA2' : '#FFDFDE'))
      .attr('stroke', '#fff')
      .attr('stroke-width', 2);

    node
      .append('text')
      .text((d) => d.label)
      .attr('y', (d) => (d.isTarget ? 16 : radiusScale(d.degree)) + 5)
      .attr('font-size', '10px');

    /** ---------- Shortest Path ---------- */

    function getShortestPaths(startId: string) {
      if (!targetId) return { nodes: new Set<string>(), links: new Set<number>() };

      const queue: string[][] = [[startId]];
      const visited = new Set<string>([startId]);

      const pathNodes = new Set<string>();
      const pathLinks = new Set<number>();

      while (queue.length) {
        const path = queue.shift()!;
        const current = path[path.length - 1];

        if (current === targetId) {
          path.forEach((n, i) => {
            pathNodes.add(n);
            if (i < path.length - 1) {
              const l = links.find(
                (l) =>
                  (l.source.id === path[i] && l.target.id === path[i + 1]) ||
                  (l.source.id === path[i + 1] && l.target.id === path[i])
              );
              if (l) pathLinks.add(l.id);
            }
          });
          continue;
        }

        const neighbors = links.filter(
          (l) => l.source.id === current || l.target.id === current
        );

        neighbors.forEach((l) => {
          const next =
            l.source.id === current ? l.target.id : l.source.id;

          if (!visited.has(next)) {
            visited.add(next);
            queue.push([...path, next]);
          }
        });
      }

      return { nodes: pathNodes, links: pathLinks };
    }

    /** ---------- Events ---------- */

    node.on('mouseover', function (event, d) {
      const path = getShortestPaths(d.id);

      node.attr('opacity', (n) => (path.nodes.has(n.id) ? 1 : 0.2));

      link
        .attr('stroke-opacity', (l) => (path.links.has(l.id) ? 1 : 0.1))
        .attr('stroke', (l) => (path.links.has(l.id) ? '#6A7BA2' : '#aaa'));

      const qid = d.id.replace('wd:', '');

      tooltip
        .style('opacity', 1)
        .html(`<b>${d.label}</b><br/>Loading...`)
        .style('left', event.offsetX + 10 + 'px')
        .style('top', event.offsetY + 'px');

      if (wikiCache[qid]) {
        tooltip.html(`<b>${d.label}</b><br/>${wikiCache[qid]}`);
      } else {
        fetch(
          `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=descriptions&languages=en&format=json&origin=*`
        )
          .then((res) => res.json())
          .then((data) => {
            const desc =
              data.entities[qid]?.descriptions?.en?.value ||
              'No description';
            wikiCache[qid] = desc;
            tooltip.html(`<b>${d.label}</b><br/>${desc}`);
          });
      }
    });

    node.on('mouseout', () => {
      node.attr('opacity', 1);
      link.attr('stroke-opacity', 0.6).attr('stroke', '#aaa');
      tooltip.style('opacity', 0);
    });

    node.on('click', (_, d) => {
      const qid = d.id.replace('wd:', '');
      window.open(`https://www.wikidata.org/wiki/${qid}`, '_blank');
    });

    /** ---------- Tick ---------- */

    simulation.on('tick', () => {
      link
        .attr('x1', (d) => d.source.x!)
        .attr('y1', (d) => d.source.y!)
        .attr('x2', (d) => d.target.x!)
        .attr('y2', (d) => d.target.y!);

      node.attr('transform', (d) => `translate(${d.x},${d.y})`);
    });
  

    return () => {
      container.selectAll('*').remove();
    };
  }, [graph]);

  return <div ref={containerRef} className="relative" />;
}