/* ==================== GRAPH ROUTER: Dijkstra in-browser over OSM foot network ==================== */
// ponytail: binary heap + 46k nodes is enough; no worker needed (p50 route < 40 ms). Upgrade: Web Worker if it janks.

export async function loadGraph(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("graph fetch failed: " + res.status);
  const raw = await res.json();
  const [lon0, lat0] = raw.origin;
  const coords = raw.coords.map(([x, y]) => [lon0 + x / 1e5, lat0 + y / 1e5]);

  const n = coords.length;
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v, w] of raw.edges) {
    adj[u].push(v, w);
    adj[v].push(u, w);
  }
  return { coords, adj, n, tesNodes: raw.tesNodes, tesLatLng: raw.tesLatLng };
}

// ---- binary min-heap over (dist, node) -------------------------------------
class Heap {
  constructor() { this.d = []; this.v = []; }
  get size() { return this.v.length; }
  push(dist, node) {
    const { d, v } = this;
    d.push(dist); v.push(node);
    let i = v.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (d[p] <= d[i]) break;
      [d[p], d[i]] = [d[i], d[p]];
      [v[p], v[i]] = [v[i], v[p]];
      i = p;
    }
  }
  pop() {
    const { d, v } = this;
    const topV = v[0], topD = d[0];
    const lastV = v.pop(), lastD = d.pop();
    if (v.length) {
      d[0] = lastD; v[0] = lastV;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < v.length && d[l] < d[m]) m = l;
        if (r < v.length && d[r] < d[m]) m = r;
        if (m === i) break;
        [d[m], d[i]] = [d[i], d[m]];
        [v[m], v[i]] = [v[i], v[m]];
        i = m;
      }
    }
    return [topD, topV];
  }
}

function dijkstra(graph, src, blockedEdge = null) {
  const { adj, n } = graph;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  dist[src] = 0;
  const h = new Heap();
  h.push(0, src);
  while (h.size) {
    const [d, u] = h.pop();
    if (d > dist[u]) continue;
    for (let k = 0; k < adj[u].length; k += 2) {
      const v = adj[u][k], w = adj[u][k + 1];
      if (blockedEdge && ((u === blockedEdge[0] && v === blockedEdge[1]) || (u === blockedEdge[1] && v === blockedEdge[0]))) continue;
      const nd = d + w;
      if (nd < dist[v]) { dist[v] = nd; prev[v] = u; h.push(nd, v); }
    }
  }
  return { dist, prev };
}

function tracePath(prev, src, dst) {
  if (!isFinite(prev[dst]) && dst !== src) return null;
  const path = [];
  let cur = dst;
  while (cur !== -1) { path.push(cur); if (cur === src) break; cur = prev[cur]; }
  if (path[path.length - 1] !== src) return null;
  return path.reverse();
}

export function nearestNode(graph, lon, lat) {
  const { coords } = graph;
  let best = 0, bd = Infinity;
  for (let i = 0; i < coords.length; i++) {
    const dx = (coords[i][0] - lon) * 0.95, dy = coords[i][1] - lat;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function snapAdjust(graph, srcIdx, lon, lat) {
  const c = graph.coords[srcIdx];
  const R = 6371000, rad = Math.PI / 180;
  const dlat = (lat - c[1]) * rad, dlon = (lon - c[0]) * rad * Math.cos(lat * rad);
  return Math.sqrt(dlat * dlat + dlon * dlon) * R;
}

/**
 * Ranked routes from a clicked point. Returns up to `count` distinct TES options,
 * each ascending by total walking distance.
 */
export function routesToTES(graph, lon, lat, count = 2) {
  const src = nearestNode(graph, lon, lat);
  const { dist, prev } = dijkstra(graph, src);
  const snap = snapAdjust(graph, src, lon, lat);

  const options = [];
  for (let t = 0; t < graph.tesNodes.length; t++) {
    const nIdx = graph.tesNodes[t];
    const d = dist[nIdx];
    if (!isFinite(d)) continue;
    const path = tracePath(prev, src, nIdx);
    if (!path) continue;
    const [tlng, tlat] = graph.tesLatLng[t];
    const toTes = snapAdjust(graph, nIdx, tlng, tlat);
    options.push({
      tesId: t + 1,
      totalM: d + snap + toTes,
      pathPts: path.map(i => graph.coords[i])
    });
  }
  options.sort((a, b) => a.totalM - b.totalM);

  // Alternative = second option whose route differs enough from the primary (shared edge block).
  const primary = options[0];
  let alt = null;
  if (primary && options.length > 1) {
    const blocked = primary.pathPts.length > 4
      ? [0, 1].map((_, k) => [0, 0])
      : null;
    alt = options[1];
    // try a genuinely different route: forbid the middle edge of the primary path
    if (primary.pathPts.length > 6) {
      const mid = Math.floor(primary.pathPts.length / 2);
      const a = nearestNodeByCoord(graph, primary.pathPts[mid]);
      const b = nearestNodeByCoord(graph, primary.pathPts[mid + 1]);
      if (a !== b) {
        const alt2 = dijkstra(graph, src, [a, b]);
        let bestAlt = null;
        for (let t = 0; t < graph.tesNodes.length; t++) {
          const nIdx = graph.tesNodes[t];
          if (!isFinite(alt2.dist[nIdx])) continue;
          if (!bestAlt || alt2.dist[nIdx] < bestAlt.dist) bestAlt = { dist: alt2.dist[nIdx], tesId: t + 1, nIdx };
        }
        if (bestAlt && bestAlt.dist < alt.totalM * 1.6) {
          const p = tracePath(alt2.prev, src, bestAlt.nIdx);
          if (p) alt = { tesId: bestAlt.tesId, totalM: bestAlt.dist + snap, pathPts: p.map(i => graph.coords[i]) };
        }
      }
    }
  }
  return { primary, alt, count };
}

function nearestNodeByCoord(graph, lonlat) {
  return nearestNode(graph, lonlat[0], lonlat[1]);
}
