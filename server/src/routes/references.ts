import { Router } from 'express';
import crypto from 'node:crypto';
import { db, nowIso, syncBibtexFileOnDisk } from '../db.js';
import { buildBibtex, makeCiteKey, parseBibtexEntries } from '../lib/bibtex.js';
import type { ReadingStatus, Reference } from '../../../shared/types.js';

export const referencesRouter = Router();

interface RefRow {
  id: string;
  project_id: string;
  cite_key: string;
  title: string;
  authors_json: string;
  year: string;
  venue: string;
  doi: string;
  arxiv_id: string;
  url: string;
  pdf_url: string;
  abstract: string;
  bibtex: string;
  tags_json: string;
  status: ReadingStatus;
  openalex_id: string;
  citation_count: number | null;
  created_at: string;
  updated_at: string;
}

function mapRef(row: RefRow): Reference {
  return {
    id: row.id,
    projectId: row.project_id,
    citeKey: row.cite_key,
    title: row.title,
    authors: JSON.parse(row.authors_json || '[]'),
    year: row.year,
    venue: row.venue,
    doi: row.doi,
    arxivId: row.arxiv_id,
    url: row.url,
    pdfUrl: row.pdf_url,
    abstract: row.abstract,
    bibtex: row.bibtex,
    tags: JSON.parse(row.tags_json || '[]'),
    status: row.status,
    openAlexId: row.openalex_id,
    citationCount: row.citation_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function insertReference(projectId: string, payload: Partial<Reference> & { title: string }): Reference {
  const id = crypto.randomUUID();
  const now = nowIso();
  const authors = Array.isArray(payload.authors) ? payload.authors.map(String) : [];
  const year = String(payload.year ?? '');
  const venue = String(payload.venue ?? '');
  const doi = String(payload.doi ?? '');
  const arxivId = String(payload.arxivId ?? '');
  const url = String(payload.url ?? '');
  const pdfUrl = String(payload.pdfUrl ?? '');
  const abstract = String(payload.abstract ?? '');
  const tags = Array.isArray(payload.tags) ? payload.tags.map(String) : [];
  const status: ReadingStatus = payload.status || 'to-read';
  const openAlexId = String(payload.openAlexId ?? '');
  const citationCount = typeof payload.citationCount === 'number' ? payload.citationCount : null;

  let citeKey = (payload.citeKey && payload.citeKey.trim()) || makeCiteKey(authors, year, payload.title);
  // Ensure uniqueness within project
  const existingKeys = new Set(
    (db.prepare('SELECT cite_key FROM refs WHERE project_id = ?').all(projectId) as { cite_key: string }[]).map(
      (r) => r.cite_key
    )
  );
  if (existingKeys.has(citeKey)) {
    let suffix = 2;
    while (existingKeys.has(`${citeKey}${suffix}`)) suffix += 1;
    citeKey = `${citeKey}${suffix}`;
  }

  const bibtex =
    payload.bibtex && payload.bibtex.trim()
      ? payload.bibtex.trim()
      : buildBibtex({ citeKey, title: payload.title, authors, year, venue, doi, url });

  db.prepare(
    `INSERT INTO refs (
      id, project_id, cite_key, title, authors_json, year, venue, doi, arxiv_id,
      url, pdf_url, abstract, bibtex, tags_json, status, openalex_id, citation_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    projectId,
    citeKey,
    payload.title.trim(),
    JSON.stringify(authors),
    year,
    venue,
    doi,
    arxivId,
    url,
    pdfUrl,
    abstract,
    bibtex,
    JSON.stringify(tags),
    status,
    openAlexId,
    citationCount,
    now,
    now
  );

  const row = db.prepare('SELECT * FROM refs WHERE id = ?').get(id) as RefRow;
  syncBibtexFileOnDisk();
  return mapRef(row);
}

referencesRouter.get('/', (req, res) => {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : '';
  const rows = (
    projectId
      ? db.prepare('SELECT * FROM refs WHERE project_id = ? ORDER BY updated_at DESC').all(projectId)
      : db.prepare('SELECT * FROM refs ORDER BY updated_at DESC').all()
  ) as RefRow[];
  res.json(rows.map(mapRef));
});

referencesRouter.get('/lookup', async (req, res) => {
  const raw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!raw) {
    res.status(400).json({ error: 'Provide a DOI or arXiv ID' });
    return;
  }

  try {
    // Detect arXiv ID (e.g., 1706.03762, arXiv:2307.08691, or arxiv.org/abs/...)
    const arxivMatch = raw.match(/(?:arxiv\.org\/(?:abs|pdf)\/|arxiv:)?(\d{4}\.\d{4,5}(?:v\d+)?)/i);
    if (arxivMatch && !raw.startsWith('10.')) {
      const arxivId = arxivMatch[1];
      const resp = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`, {
        headers: { 'User-Agent': 'ResHub/0.1 (mailto:research@reshub.local)' },
      });
      const xml = await resp.text();
      const entry = xml.match(/<entry>([\s\S]*?)<\/entry>/)?.[1];
      if (!entry) {
        res.status(404).json({ error: 'arXiv paper not found' });
        return;
      }
      const title = (entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '').replace(/\s+/g, ' ').trim();
      const summary = (entry.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] || '').replace(/\s+/g, ' ').trim();
      const published = entry.match(/<published>(\d{4})/)?.[1] || '';
      const authors = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map((m) => m[1].trim());
      const doi = entry.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/)?.[1]?.trim() || '';

      res.json({
        title,
        authors,
        year: published,
        venue: `arXiv:${arxivId}`,
        arxivId,
        doi,
        url: `https://arxiv.org/abs/${arxivId}`,
        pdfUrl: `https://arxiv.org/pdf/${arxivId}.pdf`,
        abstract: summary,
        citeKey: makeCiteKey(authors, published, title),
      });
      return;
    }

    // Otherwise treat as DOI via Crossref
    const cleanDoi = raw.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();
    const resp = await fetch(`https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`, {
      headers: { 'User-Agent': 'ResHub/0.1 (mailto:research@reshub.local)' },
    });
    if (!resp.ok) {
      res.status(404).json({ error: 'DOI could not be resolved via Crossref' });
      return;
    }
    const json = (await resp.json()) as {
      message?: {
        title?: string[];
        author?: { given?: string; family?: string }[];
        'container-title'?: string[];
        issued?: { 'date-parts'?: number[][] };
        URL?: string;
        abstract?: string;
        'is-referenced-by-count'?: number;
      };
    };
    const msg = json.message;
    if (!msg) {
      res.status(404).json({ error: 'No metadata returned for DOI' });
      return;
    }
    const title = msg.title?.[0] || cleanDoi;
    const authors = (msg.author || []).map((a) => [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean);
    const year = String(msg.issued?.['date-parts']?.[0]?.[0] ?? '');
    const venue = msg['container-title']?.[0] || '';
    const abstract = (msg.abstract || '').replace(/<[^>]+>/g, '').trim();

    res.json({
      title,
      authors,
      year,
      venue,
      doi: cleanDoi,
      url: msg.URL || `https://doi.org/${cleanDoi}`,
      abstract,
      citationCount: typeof msg['is-referenced-by-count'] === 'number' ? msg['is-referenced-by-count'] : null,
      citeKey: makeCiteKey(authors, year, title),
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Metadata lookup failed' });
  }
});

referencesRouter.post('/', (req, res) => {
  const { projectId, title } = req.body ?? {};
  if (!projectId || !title) {
    res.status(400).json({ error: 'projectId and title are required' });
    return;
  }
  const created = insertReference(String(projectId), req.body);
  res.status(201).json(created);
});

referencesRouter.post('/import-bibtex', (req, res) => {
  const { projectId, bibtex } = req.body ?? {};
  if (!projectId || typeof bibtex !== 'string') {
    res.status(400).json({ error: 'projectId and bibtex are required' });
    return;
  }
  const parsed = parseBibtexEntries(bibtex);
  if (parsed.length === 0) {
    res.status(400).json({ error: 'No valid BibTeX entries found' });
    return;
  }
  const created = parsed.map((entry) => insertReference(String(projectId), entry));
  res.status(201).json(created);
});

referencesRouter.patch('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM refs WHERE id = ?').get(req.params.id) as RefRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Reference not found' });
    return;
  }
  const cur = mapRef(existing);
  const title = typeof req.body?.title === 'string' ? req.body.title : cur.title;
  const citeKey = typeof req.body?.citeKey === 'string' ? req.body.citeKey : cur.citeKey;
  const authors = Array.isArray(req.body?.authors) ? req.body.authors : cur.authors;
  const year = typeof req.body?.year === 'string' ? req.body.year : cur.year;
  const venue = typeof req.body?.venue === 'string' ? req.body.venue : cur.venue;
  const status = typeof req.body?.status === 'string' ? req.body.status : cur.status;
  const tags = Array.isArray(req.body?.tags) ? req.body.tags : cur.tags;
  const abstract = typeof req.body?.abstract === 'string' ? req.body.abstract : cur.abstract;
  const bibtex = typeof req.body?.bibtex === 'string' ? req.body.bibtex : cur.bibtex;
  const now = nowIso();

  db.prepare(
    `UPDATE refs
     SET cite_key = ?, title = ?, authors_json = ?, year = ?, venue = ?, status = ?, tags_json = ?, abstract = ?, bibtex = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    citeKey,
    title,
    JSON.stringify(authors),
    year,
    venue,
    status,
    JSON.stringify(tags),
    abstract,
    bibtex,
    now,
    req.params.id
  );

  const updated = db.prepare('SELECT * FROM refs WHERE id = ?').get(req.params.id) as RefRow;
  syncBibtexFileOnDisk();
  res.json(mapRef(updated));
});

referencesRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM refs WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Reference not found' });
    return;
  }
  syncBibtexFileOnDisk();
  res.status(204).end();
});
