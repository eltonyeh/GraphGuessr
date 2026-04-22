'use client';

import { useEffect, useRef } from 'react';
import * as d3 from 'd3';

type GraphNode = { id: string; label: string; isTarget?: boolean; degree: number; x?: number; y?: number; fx?: number | null; fy?: number | null; };
type GraphLink = { id: number; nodeA: string; nodeB: string; source: GraphNode; target: GraphNode; };
type RawGraphData = { nodes: { id: string; label: string; isTarget?: boolean; }[]; edges: { nodeA: string; nodeB: string; }[]; };
interface KnowledgeGraphProps { graph:  RawGraphData | string; }

export default function KnowledgeGraph({ graph }: KnowledgeGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = d3.select(containerRef.current);
    container.selectAll('*').remove();

    // Internal simulation dimensions
    const width = 800;
    const height = 600;

    const tooltip = container.append('div')
      .style('position', 'absolute').style('opacity', 0).style('background', '#ffffff')
      .style('padding', '12px').style('border', '1px solid #676f9d').style('border-radius', '8px')
      .style('font-family', 'sans-serif').style('color', '#2d3250')
      .style('box-shadow', '0 4px 15px rgba(45, 50, 80, 0.1)')
      .style('pointer-events', 'none').style('z-index', '1000').style('max-width', '250px');

    const graphData: RawGraphData = typeof graph === 'string' ? JSON.parse(graph) : graph;
    const nodes: GraphNode[] = graphData.nodes.map((d) => ({ ...d, degree: 0 }));
    const links: GraphLink[] = graphData.edges.map((d, i) => ({ id: i, nodeA: d.nodeA, nodeB: d.nodeB, source: d.nodeA as unknown as GraphNode, target: d.nodeB as unknown as GraphNode }));

    const targetId = nodes.find((n) => n.isTarget)?.id || null;
    const wikiCache: Record<string, string> = {};

    links.forEach((l) => {
      const s = nodes.find((n) => n.id === l.nodeA);
      const t = nodes.find((n) => n.id === l.nodeB);
      if (s) s.degree++;
      if (t) t.degree++;
    });

    const nonTarget = nodes.filter((n) => !n.isTarget);
    const maxDegree = d3.max(nonTarget, (d) => d.degree) || 1;
    const minDegree = d3.min(nonTarget, (d) => d.degree) || 1;
    const radiusScale = d3.scaleLinear().domain([minDegree, maxDegree]).range([8, 16]);

    const svg = container.append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('background', '#f4f5f7')
      .style('border', 'none').style('outline', 'none')
      .style('cursor', 'grab');

    // Create an inner group that will handle the semantic zooming/panning
    const innerGroup = svg.append('g');

    // Setup D3 Zoom
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4]) // Allow zooming out to 10% and in to 400%
      .on('zoom', (event) => {
        innerGroup.attr('transform', event.transform);
      });

    // Attach zoom behavior to the main SVG
    svg.call(zoom);

    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id((d) => d.id).distance(140))
      .force('charge', d3.forceManyBody().strength(-500))
      .force('center', d3.forceCenter(width / 2, height / 2));

    // Append everything to innerGroup instead of SVG so it zooms together
    const link = innerGroup.append('g').attr('stroke', '#676f9d').attr('stroke-opacity', 0.5)
      .selectAll('line').data(links).join('line').attr('stroke-width', 2);

    const drag = d3.drag<SVGGElement, GraphNode>()
      .on('start', (event, d) => { if (!event.active) simulation.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
      .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y; })
      .on('end', (event, d) => { if (!event.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; });

    const node = innerGroup.append('g').selectAll<SVGGElement, GraphNode>('g').data(nodes).join('g').style('cursor', 'pointer').call(drag);

    node.append('circle').attr('r', (d) => (d.isTarget ? 20 : radiusScale(d.degree)))
      .attr('fill', (d) => (d.isTarget ? '#f9b17a' : '#676f9d'));

    const labelGroup = node.append('g');
    labelGroup.append('text').text((d) => d.label)
      .attr('y', (d) => (d.isTarget ? 20 : radiusScale(d.degree)) + 6).attr('dominant-baseline', 'hanging').attr('text-anchor', 'middle')
      .style('font-family', 'sans-serif').style('font-size', '12px').style('font-weight', '700').style('fill', '#2d3250')
      .style('pointer-events', 'none').style('stroke', '#ffffff').style('stroke-width', '4px').style('stroke-linejoin', 'round').style('opacity', '0.9');

    labelGroup.append('text').text((d) => d.label)
      .attr('y', (d) => (d.isTarget ? 20 : radiusScale(d.degree)) + 6).attr('dominant-baseline', 'hanging').attr('text-anchor', 'middle')
      .style('font-family', 'sans-serif').style('font-size', '12px').style('font-weight', '700').style('fill', '#2d3250').style('pointer-events', 'none');

    function getShortestPathsToTarget(startNodeId: string) {
      if (!targetId) return { nodes: new Set<string>(), links: new Set<number>() };
      if (startNodeId === targetId) return { nodes: new Set([startNodeId]), links: new Set<number>() };
      const queue: string[][] = [[startNodeId]];
      const distances = new Map<string, number>(); distances.set(startNodeId, 0);
      let shortestPathLength = Infinity; const validPaths: string[][] = [];

      while (queue.length > 0) {
        const path = queue.shift()!; const currentNode = path[path.length - 1]; const currentDist = path.length - 1;
        if (currentDist >= shortestPathLength) continue;
        const neighbors = links.filter((l) => l.source.id === currentNode || l.target.id === currentNode);
        for (const l of neighbors) {
          const nextNode = l.source.id === currentNode ? l.target.id : l.source.id;
          if (nextNode === targetId) { shortestPathLength = currentDist + 1; validPaths.push([...path, nextNode]); }
          else {
            const knownDist = distances.get(nextNode);
            if (knownDist === undefined || currentDist + 1 <= knownDist) { distances.set(nextNode, currentDist + 1); queue.push([...path, nextNode]); }
          }
        }
      }
      const pathNodes = new Set<string>(); const pathLinks = new Set<number>();
      for (const path of validPaths) {
        for (let i = 0; i < path.length; i++) {
          pathNodes.add(path[i]);
          if (i < path.length - 1) {
            const n1 = path[i]; const n2 = path[i + 1];
            const linkObj = links.find((l) => (l.source.id === n1 && l.target.id === n2) || (l.source.id === n2 && l.target.id === n1));
            if (linkObj) pathLinks.add(linkObj.id);
          }
        }
      }
      return { nodes: pathNodes, links: pathLinks };
    }

    node.on('mouseover', function (event, d) {
      const pathData = getShortestPathsToTarget(d.id);
      node.attr('opacity', (n) => (pathData.nodes.has(n.id) ? 1 : 0.2));
      link.attr('stroke-opacity', (l) => (pathData.links.has(l.id) ? 1 : 0.1))
          .attr('stroke', (l) => (pathData.links.has(l.id) ? '#f9b17a' : '#676f9d'))
          .attr('stroke-width', (l) => (pathData.links.has(l.id) ? 3 : 2));

      const qid = d.id.replace('wd:', '');
      const [x, y] = d3.pointer(event, containerRef.current);

      tooltip.style('opacity', 1).html(`<div style="font-weight:700;margin-bottom:4px;">${d.label}</div><div style="font-size:11px;color:#676f9d;">Loading...</div>`)
             .style('left', `${x + 20}px`).style('top', `${y - 10}px`);

      if (wikiCache[qid]) {
        tooltip.html(`<div style="font-weight:700;margin-bottom:4px;">${d.label}</div><div style="font-size:11px;color:#424769;line-height:1.4;">${wikiCache[qid]}</div>`);
      } else {
        fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=descriptions&languages=en&format=json&origin=*`)
          .then((res) => res.json())
          .then((data) => {
            const desc = data.entities[qid]?.descriptions?.en?.value || 'No detailed description available on Wikidata.';
            wikiCache[qid] = desc;
            tooltip.html(`<div style="font-weight:700;margin-bottom:4px;">${d.label}</div><div style="font-size:11px;color:#424769;line-height:1.4;">${desc}</div>`);
          }).catch(() => tooltip.html(`<div style="font-weight:700;margin-bottom:4px;">${d.label}</div><div style="font-size:11px;color:#424769;">Failed to connect.</div>`));
      }
    });

    node.on('mousemove', function (event) {
      const [x, y] = d3.pointer(event, containerRef.current);
      tooltip.style('left', `${x + 20}px`).style('top', `${y - 10}px`);
    });

    node.on('mouseout', () => {
      node.attr('opacity', 1);
      link.attr('stroke-opacity', 0.5).attr('stroke', '#676f9d').attr('stroke-width', 2);
      tooltip.style('opacity', 0);
    });

    node.on('click', (_, d) => { window.open(`https://www.wikidata.org/wiki/${d.id.replace('wd:', '')}`, '_blank'); });

    simulation.on('tick', () => {
      link.attr('x1', (d) => d.source.x!).attr('y1', (d) => d.source.y!).attr('x2', (d) => d.target.x!).attr('y2', (d) => d.target.y!);
      node.attr('transform', (d) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); container.selectAll('*').remove(); };
  }, [graph]);

  return <div ref={containerRef} className="w-full h-full" />;
}