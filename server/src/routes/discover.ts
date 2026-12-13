import { Router } from 'express';
import type { DiscoveredPaper } from '../../../shared/types.js';

export const discoverRouter = Router();

const UA = 'ResHub/0.1 (mailto:research@reshub.local)';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had',
  'not', 'but', 'can', 'will', 'their', 'they', 'them', 'our', 'your', 'into', 'over', 'more',
  'most', 'such', 'than', 'then', 'when', 'where', 'which', 'while', 'what', 'who', 'how', 'why',
  'been', 'being', 'also', 'both', 'each', 'many', 'some', 'only', 'very', 'well', 'used', 'using',
  'use', 'based', 'between', 'through', 'during', 'before', 'after', 'above', 'below', 'under',
  'paper', 'study', 'work', 'approach', 'method', 'methods', 'results', 'result', 'section',
  'table', 'figure', 'equation', 'abstract', 'introduction', 'conclusion', 'show', 'shows', 'shown',
  'present', 'presents', 'propose', 'proposed', 'demonstrate', 'however', 'therefore', 'thus',
  'given', 'across', 'within', 'without', 'other', 'these', 'those', 'about', 'there', 'here',
  'today', 'name', 'untitled', 'draft', 'notes', 'begin', 'end', 'textbf', 'textit', 'cite',
]);

export function extractResearchKeywords(rawText: string): string[] {
  const cleaned = rawText
    .replace(/<[^>]+>/g, ' ')
    .replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, ' ')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .toLowerCase();

  const words = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length >= 4 && !/^\d+$/.test(w) && !STOP_WORDS.has(w));

  const counts = new Map<string, number>();
  for (const w of words) {
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([word]) => word);
}

interface OpenAlexWork {
  id?: string;
  doi?: string | null;
  title?: string;
  display_name?: string;
  publication_year?: number;
  cited_by_count?: number;
  authorships?: { author?: { display_name?: string } }[];
  primary_location?: {
    landing_page_url?: string | null;
    pdf_url?: string | null;
    source?: { display_name?: string | null } | null;
  } | null;
  best_oa_location?: {
    pdf_url?: string | null;
    landing_page_url?: string | null;
  } | null;
  open_access?: {
    is_oa?: boolean;
    oa_url?: string | null;
  } | null;
  abstract_inverted_index?: Record<string, number[]> | null;
  topics?: { display_name?: string }[];
  related_works?: string[];
  referenced_works?: string[];
}

function reconstructAbstract(inverted?: Record<string, number[]> | null): string {
  if (!inverted) return '';
  const words: string[] = [];
  for (const [token, positions] of Object.entries(inverted)) {
    for (const pos of positions) {
      words[pos] = token;
    }
  }
  return words.filter(Boolean).join(' ').slice(0, 1200);
}

function shortOpenAlexId(id?: string): string {
  if (!id) return '';
  const idx = id.lastIndexOf('/');
  return idx >= 0 ? id.slice(idx + 1) : id;
}

function mapOpenAlexWork(w: OpenAlexWork): DiscoveredPaper {
  const oaId = shortOpenAlexId(w.id);
  const doi = w.doi ? w.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') : undefined;
  const pdfUrl =
    w.best_oa_location?.pdf_url ||
    w.primary_location?.pdf_url ||
    (w.open_access?.oa_url?.toLowerCase().endsWith('.pdf') ? w.open_access.oa_url : '') ||
    '';
  const url =
    w.primary_location?.landing_page_url ||
    w.open_access?.oa_url ||
    (doi ? `https://doi.org/${doi}` : w.id || '');

  return {
    id: `oa:${oaId || Math.random().toString(36).slice(2)}`,
    source: 'openalex',
    openAlexId: oaId,
    doi,
    title: w.display_name || w.title || 'Untitled Work',
    authors: (w.authorships || [])
      .map((a) => a.author?.display_name || '')
      .filter(Boolean)
      .slice(0, 8),
    year: w.publication_year ? String(w.publication_year) : '',
    venue: w.primary_location?.source?.display_name || '',
    abstract: reconstructAbstract(w.abstract_inverted_index),
    citationCount: typeof w.cited_by_count === 'number' ? w.cited_by_count : null,
    citationSource: typeof w.cited_by_count === 'number' ? 'openalex' : undefined,
    openAlexCitationCount: typeof w.cited_by_count === 'number' ? w.cited_by_count : null,
    url,
    pdfUrl,
    isOpenAccess: Boolean(w.open_access?.is_oa || pdfUrl),
    topics: (w.topics || [])
      .map((t) => t.display_name || '')
      .filter(Boolean)
      .slice(0, 3),
  };
}

async function searchOpenAlex(params: {
  q: string;
  yearFrom?: string;
  yearTo?: string;
  openAccessOnly?: boolean;
  sort?: string;
  perPage?: number;
}): Promise<DiscoveredPaper[]> {
  const url = new URL('https://api.openalex.org/works');
  url.searchParams.set('search', params.q);
  url.searchParams.set('per-page', String(params.perPage ?? 12));

  const filters: string[] = [];
  if (params.yearFrom && /^\d{4}$/.test(params.yearFrom)) {
    filters.push(`from_publication_date:${params.yearFrom}-01-01`);
  }
  if (params.yearTo && /^\d{4}$/.test(params.yearTo)) {
    filters.push(`to_publication_date:${params.yearTo}-12-31`);
  }
  if (params.openAccessOnly) {
    filters.push('is_oa:true');
  }
  if (filters.length) {
    url.searchParams.set('filter', filters.join(','));
  }

  if (params.sort === 'citations') {
    url.searchParams.set('sort', 'cited_by_count:desc');
  } else if (params.sort === 'recent') {
    url.searchParams.set('sort', 'publication_date:desc');
  }

  const resp = await fetch(url.toString(), { headers: { 'User-Agent': UA } });
  if (!resp.ok) throw new Error(`OpenAlex returned ${resp.status}`);
  const data = (await resp.json()) as { results?: OpenAlexWork[] };
  return (data.results || []).map(mapOpenAlexWork);
}

async function searchArxiv(q: string, maxResults = 8, sort?: string): Promise<DiscoveredPaper[]> {
  const url = new URL('https://export.arxiv.org/api/query');
  url.searchParams.set('search_query', `all:${q}`);
  url.searchParams.set('start', '0');
  url.searchParams.set('max_results', String(maxResults));
  if (sort === 'recent') {
    url.searchParams.set('sortBy', 'submittedDate');
    url.searchParams.set('sortOrder', 'descending');
  }

  const resp = await fetch(url.toString(), { headers: { 'User-Agent': UA } });
  if (!resp.ok) throw new Error(`arXiv returned ${resp.status}`);
  const xml = await resp.text();

  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  return entries.map((m) => {
    const entry = m[1];
    const idUrl = (entry.match(/<id>([\s\S]*?)<\/id>/)?.[1] || '').trim();
    const arxivId = idUrl.split('/abs/')[1]?.replace(/v\d+$/, '') || '';
    const title = (entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] || 'Untitled Preprint').replace(/\s+/g, ' ').trim();
    const summary = (entry.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] || '').replace(/\s+/g, ' ').trim();
    const year = entry.match(/<published>(\d{4})/)?.[1] || '';
    const authors = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map((a) => a[1].trim());
    const doi = entry.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/)?.[1]?.trim();
    const categories = [...entry.matchAll(/<category[^>]*term="([^"]+)"/g)]
      .map((c) => c[1])
      .slice(0, 3);

    return {
      id: `arxiv:${arxivId || Math.random().toString(36).slice(2)}`,
      source: 'arxiv',
      arxivId,
      doi,
      title,
      authors,
      year,
      venue: arxivId ? `arXiv:${arxivId}` : 'arXiv',
      abstract: summary,
      citationCount: null,
      url: arxivId ? `https://arxiv.org/abs/${arxivId}` : idUrl,
      pdfUrl: arxivId ? `https://arxiv.org/pdf/${arxivId}.pdf` : '',
      isOpenAccess: true,
      topics: categories,
    };
  });
}

function normalizeDoi(doi?: string): string {
  return (doi || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim().toLowerCase();
}

/**
 * Cross-verify publisher-level citation counts via a single batched Crossref query.
 * OpenAlex's cited_by_count often includes preprints, repositories, or noisy automated matches;
 * Crossref's is-referenced-by-count reflects authoritative publisher DOI citations.
 */
async function enrichWithCrossrefCitations(papers: DiscoveredPaper[]): Promise<DiscoveredPaper[]> {
  const dois = Array.from(
    new Set(
      papers
        .map((p) => normalizeDoi(p.doi))
        .filter((d) => d && !d.startsWith('10.48550/arxiv'))
    )
  ).slice(0, 20);

  if (dois.length === 0) return papers;

  try {
    const filter = dois.map((d) => `doi:${d}`).join(',');
    const url = `https://api.crossref.org/works?filter=${encodeURIComponent(filter)}&rows=${dois.length}&select=DOI,is-referenced-by-count`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(1800),
    });
    if (!resp.ok) return papers;

    const data = (await resp.json()) as {
      message?: { items?: { DOI?: string; 'is-referenced-by-count'?: number }[] };
    };
    const crossrefMap = new Map<string, number>();
    for (const item of data.message?.items || []) {
      if (item.DOI && typeof item['is-referenced-by-count'] === 'number') {
        crossrefMap.set(normalizeDoi(item.DOI), item['is-referenced-by-count']);
      }
    }

    return papers.map((p) => {
      const doi = normalizeDoi(p.doi);
      if (doi && crossrefMap.has(doi)) {
        return {
          ...p,
          openAlexCitationCount: p.openAlexCitationCount ?? p.citationCount,
          citationCount: crossrefMap.get(doi)!,
          citationSource: 'crossref',
        };
      }
      return p;
    });
  } catch {
    return papers;
  }
}

function deduplicatePapers(papers: DiscoveredPaper[]): DiscoveredPaper[] {
  const seen = new Set<string>();
  const out: DiscoveredPaper[] = [];
  for (const p of papers) {
    const normTitle = p.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);
    if (seen.has(normTitle)) continue;
    seen.add(normTitle);
    out.push(p);
  }
  return out;
}

discoverRouter.get('/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const source = typeof req.query.source === 'string' ? req.query.source : 'all';
  const yearFrom = typeof req.query.yearFrom === 'string' ? req.query.yearFrom.trim() : undefined;
  const yearTo = typeof req.query.yearTo === 'string' ? req.query.yearTo.trim() : undefined;
  const openAccessOnly = req.query.openAccessOnly === 'true';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'relevance';

  if (!q) {
    res.status(400).json({ error: 'Search query q is required' });
    return;
  }

  try {
    const tasks: Promise<DiscoveredPaper[]>[] = [];
    if (source === 'all' || source === 'openalex') {
      tasks.push(
        searchOpenAlex({ q, yearFrom, yearTo, openAccessOnly, sort, perPage: source === 'all' ? 10 : 16 }).catch(
          () => []
        )
      );
    }
    if (source === 'all' || source === 'arxiv') {
      tasks.push(
        searchArxiv(q, source === 'all' ? 6 : 12, sort)
          .then((list) =>
            list.filter((p) => {
              if (yearFrom && p.year && Number(p.year) < Number(yearFrom)) return false;
              if (yearTo && p.year && Number(p.year) > Number(yearTo)) return false;
              return true;
            })
          )
          .catch(() => [])
      );
    }

    const batches = await Promise.all(tasks);
    let papers = await enrichWithCrossrefCitations(deduplicatePapers(batches.flat()));

    if (sort === 'citations') {
      papers = papers.sort((a, b) => (b.citationCount ?? -1) - (a.citationCount ?? -1));
    } else if (sort === 'recent') {
      papers = papers.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    }

    res.json({ papers });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Paper search failed' });
  }
});

discoverRouter.post('/from-text', async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  const extractedTerms = extractResearchKeywords(text);
  if (extractedTerms.length === 0) {
    res.status(400).json({ error: 'Write a few sentences in your document first so keywords can be extracted.' });
    return;
  }

  const query = extractedTerms.slice(0, 5).join(' ');
  try {
    const [oa, ax] = await Promise.all([
      searchOpenAlex({ q: query, perPage: 10 }).catch(() => []),
      searchArxiv(query, 5).catch(() => []),
    ]);
    const papers = await enrichWithCrossrefCitations(deduplicatePapers([...oa, ...ax]));
    res.json({
      query,
      extractedTerms,
      papers,
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Draft-based discovery failed' });
  }
});

discoverRouter.get('/related', async (req, res) => {
  const mode = typeof req.query.mode === 'string' ? req.query.mode : 'related';
  let openAlexId = typeof req.query.openAlexId === 'string' ? shortOpenAlexId(req.query.openAlexId.trim()) : '';
  const doi = typeof req.query.doi === 'string' ? req.query.doi.trim() : '';
  const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';

  try {
    let seedWork: OpenAlexWork | null = null;

    if (openAlexId) {
      const r = await fetch(`https://api.openalex.org/works/${encodeURIComponent(openAlexId)}`, {
        headers: { 'User-Agent': UA },
      });
      if (r.ok) seedWork = (await r.json()) as OpenAlexWork;
    } else if (doi) {
      const cleanDoi = doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
      const r = await fetch(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(cleanDoi)}`, {
        headers: { 'User-Agent': UA },
      });
      if (r.ok) seedWork = (await r.json()) as OpenAlexWork;
    }

    if (!seedWork && title) {
      const url = new URL('https://api.openalex.org/works');
      url.searchParams.set('search', title);
      url.searchParams.set('per-page', '1');
      const r = await fetch(url.toString(), { headers: { 'User-Agent': UA } });
      if (r.ok) {
        const d = (await r.json()) as { results?: OpenAlexWork[] };
        seedWork = d.results?.[0] ?? null;
      }
    }

    if (!seedWork?.id) {
      res.json({ papers: [], resolvedOpenAlexId: '' });
      return;
    }

    openAlexId = shortOpenAlexId(seedWork.id);

    if (mode === 'cited-by') {
      const url = new URL('https://api.openalex.org/works');
      url.searchParams.set('filter', `cites:${openAlexId}`);
      url.searchParams.set('sort', 'cited_by_count:desc');
      url.searchParams.set('per-page', '15');
      const r = await fetch(url.toString(), { headers: { 'User-Agent': UA } });
      const data = (await r.json()) as { results?: OpenAlexWork[] };
      const papers = await enrichWithCrossrefCitations((data.results || []).map(mapOpenAlexWork));
      res.json({ papers, resolvedOpenAlexId: openAlexId });
      return;
    }

    const idList =
      mode === 'references'
        ? (seedWork.referenced_works || []).slice(0, 15).map(shortOpenAlexId)
        : (seedWork.related_works || []).slice(0, 15).map(shortOpenAlexId);

    if (idList.length === 0) {
      // Graceful fallback: search by title keywords
      const fallback = await searchOpenAlex({ q: seedWork.display_name || title, perPage: 10 }).catch(() => []);
      const papers = await enrichWithCrossrefCitations(
        fallback.filter((p) => p.openAlexId !== openAlexId)
      );
      res.json({
        papers,
        resolvedOpenAlexId: openAlexId,
      });
      return;
    }

    const url = new URL('https://api.openalex.org/works');
    url.searchParams.set('filter', `openalex_id:${idList.join('|')}`);
    url.searchParams.set('per-page', '15');
    const r = await fetch(url.toString(), { headers: { 'User-Agent': UA } });
    const data = (await r.json()) as { results?: OpenAlexWork[] };
    const papers = await enrichWithCrossrefCitations((data.results || []).map(mapOpenAlexWork));
    res.json({ papers, resolvedOpenAlexId: openAlexId });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Related papers lookup failed' });
  }
});
