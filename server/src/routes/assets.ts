import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db, getUploadsRoot, nowIso, slugifyFilename } from '../db.js';
import type { Asset } from '../../../shared/types.js';

export const assetsRouter = Router();

interface AssetRow {
  id: string;
  project_id: string;
  document_id?: string | null;
  name: string;
  original_name: string;
  filename: string;
  mime_type: string;
  size: number;
  kind: Asset['kind'];
  tags_json: string;
  created_at: string;
}

function mapAsset(row: AssetRow): Asset {
  const cleanRel = row.filename.replace(/^\/+/, '');
  return {
    id: row.id,
    projectId: row.project_id,
    documentId: row.document_id ?? null,
    name: row.name,
    originalName: row.original_name,
    filename: cleanRel,
    mimeType: row.mime_type,
    size: row.size,
    kind: row.kind,
    tags: JSON.parse(row.tags_json || '[]'),
    url: `/uploads/${cleanRel}`,
    createdAt: row.created_at,
  };
}

function resolveDocumentSlug(documentId: string | null): string | null {
  if (!documentId) return null;
  const doc = db.prepare('SELECT title, file_path FROM documents WHERE id = ?').get(documentId) as
    | { title: string; file_path: string }
    | undefined;
  if (!doc) return null;
  if (doc.file_path) {
    const base = path.basename(doc.file_path, path.extname(doc.file_path));
    if (base) return slugifyFilename(base, 'paper');
  }
  return slugifyFilename(doc.title, 'paper');
}

function inferKind(mimeType: string, originalName: string): Asset['kind'] {
  const lower = originalName.toLowerCase();
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(lower)) return 'image';
  if (/\.(csv|tsv|json|xlsx|parquet|txt|bib|tex)$/.test(lower)) return 'data';
  return 'other';
}

function targetSubdir(kind: Asset['kind']): string {
  if (kind === 'image') return 'figures';
  if (kind === 'pdf') return 'pdfs';
  return 'files';
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 40 * 1024 * 1024 },
});

assetsRouter.get('/', (req, res) => {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : '';
  const rows = (
    projectId
      ? db.prepare('SELECT * FROM assets WHERE project_id = ? ORDER BY created_at DESC').all(projectId)
      : db.prepare('SELECT * FROM assets ORDER BY created_at DESC').all()
  ) as AssetRow[];
  res.json(rows.map(mapAsset));
});

assetsRouter.post('/upload', upload.single('file'), (req, res) => {
  const projectId = typeof req.body?.projectId === 'string' ? req.body.projectId : '';
  const documentId =
    typeof req.body?.documentId === 'string' && req.body.documentId.trim()
      ? req.body.documentId.trim()
      : null;
  const file = req.file;
  if (!projectId || !file) {
    res.status(400).json({ error: 'projectId and file are required' });
    return;
  }

  let tags: string[] = [];
  if (typeof req.body?.tags === 'string') {
    try {
      const parsed = JSON.parse(req.body.tags);
      if (Array.isArray(parsed)) tags = parsed.map(String);
    } catch {
      tags = [];
    }
  }

  const kind = inferKind(file.mimetype, file.originalname);
  const baseSubdir = targetSubdir(kind);
  const docSlug = resolveDocumentSlug(documentId);
  const subdir = docSlug ? `${baseSubdir}/${docSlug}` : baseSubdir;
  const ext = path.extname(file.originalname || '').slice(0, 12);
  const safeStem =
    path
      .basename(file.originalname || 'file', ext)
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 56) || 'file';

  const root = getUploadsRoot();
  const destDir = path.join(root, subdir);
  fs.mkdirSync(destDir, { recursive: true });

  let candidate = `${safeStem}${ext}`;
  if (fs.existsSync(path.join(destDir, candidate))) {
    candidate = `${safeStem}-${crypto.randomBytes(2).toString('hex')}${ext}`;
  }
  const relPath = `${subdir}/${candidate}`;
  fs.writeFileSync(path.join(destDir, candidate), file.buffer);

  const id = crypto.randomUUID();
  const now = nowIso();
  db.prepare(
    `INSERT INTO assets (id, project_id, document_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    projectId,
    documentId,
    candidate,
    file.originalname,
    relPath,
    file.mimetype,
    file.size,
    kind,
    JSON.stringify(tags),
    now
  );

  const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as AssetRow;
  res.status(201).json(mapAsset(row));
});

assetsRouter.post('/import-url', async (req, res) => {
  const { projectId, documentId = null, pdfUrl, name = 'paper', tags = [] } = req.body ?? {};
  if (!projectId || !pdfUrl || typeof pdfUrl !== 'string') {
    res.status(400).json({ error: 'projectId and pdfUrl are required' });
    return;
  }

  try {
    const parsedUrl = new URL(pdfUrl);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      res.status(400).json({ error: 'Only http/https PDF URLs are allowed' });
      return;
    }

    const resp = await fetch(parsedUrl.toString(), {
      headers: { 'User-Agent': 'ResHub/0.2 (mailto:research@reshub.local)' },
    });
    if (!resp.ok) {
      res.status(502).json({ error: `Could not download PDF (${resp.status})` });
      return;
    }

    const buffer = Buffer.from(await resp.arrayBuffer());
    if (buffer.length > 40 * 1024 * 1024) {
      res.status(413).json({ error: 'Remote PDF exceeds 40MB limit' });
      return;
    }

    const safeStem =
      String(name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 56) || 'paper';

    const cleanDocId = typeof documentId === 'string' && documentId.trim() ? documentId.trim() : null;
    const docSlug = resolveDocumentSlug(cleanDocId);
    const subdir = docSlug ? `pdfs/${docSlug}` : 'pdfs';

    const root = getUploadsRoot();
    const destDir = path.join(root, subdir);
    fs.mkdirSync(destDir, { recursive: true });

    let candidate = `${safeStem}.pdf`;
    if (fs.existsSync(path.join(destDir, candidate))) {
      candidate = `${safeStem}-${crypto.randomBytes(2).toString('hex')}.pdf`;
    }
    const relPath = `${subdir}/${candidate}`;
    fs.writeFileSync(path.join(destDir, candidate), buffer);

    const id = crypto.randomUUID();
    const now = nowIso();
    db.prepare(
      `INSERT INTO assets (id, project_id, document_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(projectId),
      cleanDocId,
      candidate,
      candidate,
      relPath,
      'application/pdf',
      buffer.length,
      'pdf',
      JSON.stringify(Array.isArray(tags) ? tags : ['paper']),
      now
    );

    const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as AssetRow;
    res.status(201).json(mapAsset(row));
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'PDF import failed' });
  }
});

assetsRouter.patch('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id) as AssetRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }
  const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : existing.name;
  const tagsJson = Array.isArray(req.body?.tags) ? JSON.stringify(req.body.tags) : existing.tags_json;
  const documentId =
    req.body?.documentId !== undefined
      ? typeof req.body.documentId === 'string' && req.body.documentId.trim()
        ? req.body.documentId.trim()
        : null
      : existing.document_id ?? null;

  db.prepare('UPDATE assets SET name = ?, tags_json = ?, document_id = ? WHERE id = ?').run(
    name,
    tagsJson,
    documentId,
    req.params.id
  );
  const updated = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id) as AssetRow;
  res.json(mapAsset(updated));
});

assetsRouter.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id) as AssetRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }
  db.prepare('DELETE FROM assets WHERE id = ?').run(req.params.id);
  const filePath = path.join(getUploadsRoot(), existing.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  res.status(204).end();
});
