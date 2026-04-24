'use client';

import { useEffect, useRef } from 'react';
import * as d3 from 'd3';

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  radius: number;
  label: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
}

const KG_CONCEPTS = [
  "Eiffel Tower", "Gothic Architecture", "Foggy", "French",
  "Cobblestone Streets", "Mount Fuji", "Shibuya Crossing", "Neon Signs",
  "Tropical Climate", "Spanish", "Brutalist", "Golden Gate Bridge",
  "Bustling Market", "Rainy", "Mandarin", "Art Deco", "Suspension Bridge",
  "Arid", "Skyscrapers", "Italian", "Snowy", "Historical Monument"
];

export default function BackgroundGraph() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || typeof window === 'undefined') return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    d3.select(containerRef.current).selectAll('*').remove();

    const svg = d3.select(containerRef.current)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('position', 'absolute')
      .style('inset', '0')
      .style('pointer-events', 'auto');

    const defs = svg.append("defs");
    const filter = defs.append("filter").attr("id", "glow-light");
    filter.append("feGaussianBlur").attr("stdDeviation", "6").attr("result", "coloredBlur");
    const feMerge = filter.append("feMerge");
    feMerge.append("feMergeNode").attr("in", "coloredBlur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    const numNodes = Math.floor(width / 22);
    const nodes: GraphNode[] = Array.from({ length: numNodes }, (_, i) => ({
      id: `node-${i}`,
      radius: Math.random() * 4 + 3,
      label: KG_CONCEPTS[i % KG_CONCEPTS.length]
    }));

    const links: GraphLink[] = [];
    for (let i = 0; i < numNodes * 1.3; i++) {
      links.push({
        source: `node-${Math.floor(Math.random() * numNodes)}`,
        target: `node-${Math.floor(Math.random() * numNodes)}`
      });
    }

    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(120).strength(0.05))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide<GraphNode>().radius(d => d.radius + 15));

    const linkLayer = svg.append('g');
    const nodeLayer = svg.append('g');
    const popupLayer = svg.append('g').style('pointer-events', 'none');

    const link = linkLayer
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', '#A9B5DF')
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.4);

    const dragBehavior = d3.drag<SVGGElement, GraphNode>()
      .on('start', (event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>, d: GraphNode) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
        d3.select(event.sourceEvent.currentTarget as SVGGElement).select('circle')
          .attr('fill', '#f9b17a')
          .attr('filter', 'url(#glow-light)')
          .attr('r', d.radius * 2);
      })
      .on('drag', (event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>, d: GraphNode) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>, d: GraphNode) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
        d3.select(event.sourceEvent.currentTarget as SVGGElement).select('circle')
          .attr('fill', '#676f9d')
          .attr('filter', null)
          .attr('r', d.radius);
      });

    const nodeGroup = nodeLayer
      .selectAll<SVGGElement, GraphNode>('g')
      .data(nodes)
      .join('g')
      .call(dragBehavior);

    let activeHoverNode: GraphNode | null = null;

    const hoverPopup = popupLayer.append('g').style('opacity', 0);
    hoverPopup.append('rect').attr('rx', 6).attr('fill', '#2d3250').attr('stroke', '#ffffff').attr('stroke-width', 2).attr('filter', 'drop-shadow(0 4px 6px rgba(45,50,80,0.2))');
    hoverPopup.append('text').attr('fill', '#ffffff').attr('font-size', '12px').attr('font-weight', '600').attr('font-family', 'sans-serif').attr('x', 14).attr('y', 18);

    let activeRandomNode: GraphNode | null = null;
    const randomPopup = popupLayer.append('g').style('opacity', 0);
    randomPopup.append('rect').attr('rx', 6).attr('fill', '#ffffff').attr('stroke', '#A9B5DF').attr('stroke-width', 1).attr('filter', 'drop-shadow(0 4px 12px rgba(45,50,80,0.1))');
    randomPopup.append('text').attr('fill', '#424769').attr('font-size', '11px').attr('font-weight', '600').attr('font-family', 'sans-serif').attr('x', 12).attr('y', 17);

    nodeGroup.append('circle')
      .attr('r', d => d.radius)
      .attr('fill', '#676f9d')
      .style('cursor', 'grab')
      .on('mouseenter', (event: MouseEvent, d: GraphNode) => {
        activeHoverNode = d;

        d3.select(event.currentTarget as SVGCircleElement)
          .transition().duration(200)
          .attr('fill', '#f9b17a')
          .attr('r', d.radius * 2.5)
          .attr('filter', 'url(#glow-light)');

        hoverPopup.select('text').text(d.label);
        const textNode = hoverPopup.select('text').node() as SVGTextElement;
        const textWidth = textNode.getComputedTextLength();
        hoverPopup.select('rect').attr('width', textWidth + 28).attr('height', 28);
        hoverPopup.transition().duration(150).style('opacity', 1);
      })
      .on('mouseleave', (event: MouseEvent, d: GraphNode) => {
        activeHoverNode = null;

        d3.select(event.currentTarget as SVGCircleElement)
          .transition().duration(300)
          .attr('fill', '#676f9d')
          .attr('r', d.radius)
          .attr('filter', null);

        hoverPopup.transition().duration(150).style('opacity', 0);
      });

    const spawnRandomPopup = () => {
      if (activeRandomNode) return;

      const availableNodes = nodes.filter(n => n.id !== activeHoverNode?.id);
      activeRandomNode = availableNodes[Math.floor(Math.random() * availableNodes.length)];

      randomPopup.select('text').text(activeRandomNode.label);
      const textNode = randomPopup.select('text').node() as SVGTextElement;
      const textWidth = textNode.getComputedTextLength();
      randomPopup.select('rect').attr('width', textWidth + 24).attr('height', 26);

      randomPopup.transition().duration(400).style('opacity', 1);

      setTimeout(() => {
        randomPopup.transition().duration(400).style('opacity', 0);
        setTimeout(() => { activeRandomNode = null; }, 400);
      }, 2500);
    };

    const interval = setInterval(spawnRandomPopup, 3500);

    simulation.on('tick', () => {
      nodes.forEach(d => {
        if (!d.fx && !d.fy) {
          const dx = d.x! - width / 2;
          const dy = d.y! - height / 2;
          d.vx! += dy * 0.0003;
          d.vy! -= dx * 0.0003;
        }
      });

      link
        .attr('x1', d => (d.source as GraphNode).x!)
        .attr('y1', d => (d.source as GraphNode).y!)
        .attr('x2', d => (d.target as GraphNode).x!)
        .attr('y2', d => (d.target as GraphNode).y!);

      nodeGroup.attr('transform', d => `translate(${d.x},${d.y})`);

      if (activeHoverNode) {
        hoverPopup.attr('transform', `translate(${activeHoverNode.x! + 15},${activeHoverNode.y! - 40})`);
      }

      if (activeRandomNode) {
        randomPopup.attr('transform', `translate(${activeRandomNode.x! + 10},${activeRandomNode.y! - 35})`);
      }
    });

    return () => {
      simulation.stop();
      clearInterval(interval);
    };
  }, []);

  return <div ref={containerRef} className="absolute inset-0 z-0" />;
}