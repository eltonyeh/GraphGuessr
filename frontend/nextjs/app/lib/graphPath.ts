// BFS returning the union of all shortest paths from startNodeId to the
// target node. Produces the node IDs and edge IDs on any shortest path.

export type GraphEdge = { id: string | number; nodeA: string; nodeB: string };

export function shortestPathsToTarget(
  startNodeId: string,
  targetId: string | null,
  edges: GraphEdge[],
): { nodes: Set<string>; links: Set<string | number> } {
  if (!targetId) return { nodes: new Set(), links: new Set() };
  if (startNodeId === targetId) return { nodes: new Set([startNodeId]), links: new Set() };

  const queue: string[][] = [[startNodeId]];
  const distances = new Map<string, number>();
  distances.set(startNodeId, 0);
  let shortestPathLength = Infinity;
  const validPaths: string[][] = [];

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const dist = path.length - 1;
    if (dist >= shortestPathLength) continue;
    const neighbors = edges.filter((e) => e.nodeA === current || e.nodeB === current);
    for (const e of neighbors) {
      const next = e.nodeA === current ? e.nodeB : e.nodeA;
      if (next === targetId) {
        shortestPathLength = dist + 1;
        validPaths.push([...path, next]);
      } else {
        const known = distances.get(next);
        if (known === undefined || dist + 1 <= known) {
          distances.set(next, dist + 1);
          queue.push([...path, next]);
        }
      }
    }
  }

  const nodes = new Set<string>();
  const links = new Set<string | number>();
  for (const path of validPaths) {
    for (let i = 0; i < path.length; i++) {
      nodes.add(path[i]);
      if (i < path.length - 1) {
        const n1 = path[i];
        const n2 = path[i + 1];
        const e = edges.find(
          (x) => (x.nodeA === n1 && x.nodeB === n2) || (x.nodeA === n2 && x.nodeB === n1),
        );
        if (e) links.add(e.id);
      }
    }
  }
  return { nodes, links };
}
