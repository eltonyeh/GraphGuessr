// Batch-fetches Wikidata metadata (P625 coord, P18 image, English
// description) via SPARQL. Results are cached per Q-ID in-memory.

export type WdNodeMetadata = {
  coord?: [number, number];
  imageUrl?: string;
  description?: string;
};

const CACHE = new Map<string, WdNodeMetadata>();

function normalize(qid: string): string {
  if (qid.startsWith('wd:')) return qid;
  if (qid.startsWith('http://www.wikidata.org/entity/')) {
    return 'wd:' + qid.replace('http://www.wikidata.org/entity/', '');
  }
  return 'wd:' + qid;
}

export async function fetchNodeMetadata(qids: string[]): Promise<Map<string, WdNodeMetadata>> {
  const normalized = qids.map(normalize);
  const uncached = normalized.filter((q) => !CACHE.has(q));

  if (uncached.length > 0) {
    const values = uncached.join(' ');
    const query = `
      SELECT ?item ?coord ?image ?description WHERE {
        VALUES ?item { ${values} }
        OPTIONAL { ?item wdt:P625 ?coord }
        OPTIONAL { ?item wdt:P18 ?image }
        OPTIONAL {
          ?item schema:description ?description .
          FILTER (LANG(?description) = "en")
        }
      }
    `;
    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`;

    try {
      const res = await fetch(url, { headers: { Accept: 'application/sparql-results+json' } });
      if (res.ok) {
        const json = await res.json();
        // Seed every requested item so items absent from the result set
        // still end up cached (and won't be re-queried).
        for (const q of uncached) CACHE.set(q, {});
        for (const b of json.results.bindings) {
          const item = 'wd:' + b.item.value.replace('http://www.wikidata.org/entity/', '');
          const meta = CACHE.get(item) ?? {};
          if (b.coord && !meta.coord) {
            const match = (b.coord.value as string).match(/Point\(([-\d.]+)\s+([-\d.]+)\)/);
            if (match) meta.coord = [parseFloat(match[1]), parseFloat(match[2])];
          }
          if (b.image && !meta.imageUrl) {
            // Special:FilePath URLs support a ?width= parameter for thumbnails.
            meta.imageUrl = `${b.image.value}?width=320`;
          }
          if (b.description && !meta.description) {
            meta.description = b.description.value;
          }
          CACHE.set(item, meta);
        }
      }
    } catch (e) {
      console.error('Wikidata fetch failed', e);
    }
  }

  const result = new Map<string, WdNodeMetadata>();
  for (const q of normalized) {
    const v = CACHE.get(q);
    if (v) result.set(q, v);
  }
  return result;
}
