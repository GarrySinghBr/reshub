export interface ParsedBibEntry {
  citeKey: string;
  title: string;
  authors: string[];
  year: string;
  venue: string;
  doi: string;
  url: string;
  abstract: string;
  bibtex: string;
}

export function makeCiteKey(authors: string[], year: string, title: string): string {
  const firstAuthor = (authors[0] || 'paper')
    .split(',')[0]
    .trim()
    .split(/\s+/)
    .slice(-1)[0]
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const yr = (year || '').replace(/[^0-9]/g, '').slice(0, 4);
  const stop = new Set(['a', 'an', 'the', 'of', 'on', 'in', 'for', 'to', 'and', 'with', 'via', 'towards']);
  const firstWord =
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .find((w) => w.length > 2 && !stop.has(w)) || 'work';
  return `${firstAuthor || 'ref'}${yr}${firstWord}`;
}

export function buildBibtex(data: {
  citeKey: string;
  title: string;
  authors: string[];
  year: string;
  venue: string;
  doi?: string;
  url?: string;
}): string {
  const lines = [
    `@article{${data.citeKey},`,
    `  title = {${data.title}},`,
    `  author = {${data.authors.join(' and ')}},`,
  ];
  if (data.venue) lines.push(`  journal = {${data.venue}},`);
  if (data.year) lines.push(`  year = {${data.year}},`);
  if (data.doi) lines.push(`  doi = {${data.doi}},`);
  if (data.url) lines.push(`  url = {${data.url}},`);
  lines.push('}');
  return lines.join('\n');
}

function cleanBibValue(val: string): string {
  return val
    .trim()
    .replace(/^[{"']|['"}]+$/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseBibtexEntries(input: string): ParsedBibEntry[] {
  const entries: ParsedBibEntry[] = [];
  const rawEntries = input.split(/(?=@[a-zA-Z]+\s*\{)/g).map((s) => s.trim()).filter(Boolean);

  for (const raw of rawEntries) {
    const header = raw.match(/^@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,([\s\S]*)\}\s*$/);
    if (!header) continue;
    const citeKey = header[2].trim();
    const body = header[3];

    const fields: Record<string, string> = {};
    const fieldRe = /([a-zA-Z_][a-zA-Z0-9_-]*)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|\d+)/g;
    let m: RegExpExecArray | null;
    while ((m = fieldRe.exec(body)) !== null) {
      fields[m[1].toLowerCase()] = cleanBibValue(m[2]);
    }

    const title = fields.title || citeKey;
    const authors = fields.author
      ? fields.author
          .split(/\s+and\s+/i)
          .map((a) => a.trim())
          .filter(Boolean)
      : [];
    const year = fields.year || '';
    const venue = fields.journal || fields.booktitle || fields.publisher || '';
    const doi = fields.doi || '';
    const url = fields.url || '';
    const abstract = fields.abstract || '';

    entries.push({
      citeKey,
      title,
      authors,
      year,
      venue,
      doi,
      url,
      abstract,
      bibtex: raw,
    });
  }

  return entries;
}
