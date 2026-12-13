import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db, nowIso, UPLOADS_DIR } from '../db.js';
import type { Asset } from '../../../shared/types.js';

export const assetsRouter = Router();

interface AssetRow {
  id: string;
  project_id: string;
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
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    originalName: row.original_name,
    filename: row.filename,
    mimeType: row.mime_type,
    size: row.size,
    kind: row.kind,
    tags: JSON.parse(row.tags_json || '[]'),
    url: `/uploads/${row.filename}`,
    createdAt: row.created_at,
  };
}

function inferKind(mimeType: string, originalName: string): Asset['kind'] {
  const lower = originalName.toLowerCase();
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(lower)) return 'image';
  if (/\.(csv|tsv|json|xlsx|parquet|txt|bib|tex)$/.test(lower)) return 'data';
  return 'other';
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').slice(0, 12);
    const safeStem = path
      .basename(file.originalname || 'file', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    cb(null, `${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safeStem}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 40 * 1024 * 1024 }, // 40 MB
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

  const id = crypto.randomUUID();
  const now = nowIso();
  const kind = inferKind(file.mimetype, file.originalname);
  const displayName = path.basename(file.originalname, path.extname(file.originalname)) || file.originalname;

  db.prepare(
    `INSERT INTO assets (id, project_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    projectId,
    displayName,
    file.originalname,
    file.filename,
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
  const { projectId, pdfUrl, name = 'Imported Paper', tags = [] } = req.body ?? {};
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
      headers: { 'User-Agent': 'ResHub/0.1 (mailto:research@reshub.local)' },
    });
    if (!resp.ok) {
      res.status(502).json({ error: `Could not download PDF (${resp.status})` });
      return;
    }

    const arrayBuf = await resp.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.length > 40 * 1024 * 1024) {
      res.status(413).json({ error: 'Remote PDF exceeds 40MB limit' });
      return;
    }

    const safeStem = String(name)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 56) || 'paper';
    const filename = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safeStem}.pdf`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);

    const id = crypto.randomUUID();
    const now = nowIso();
    db.prepare(
      `INSERT INTO assets (id, project_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(projectId),
      String(name).slice(0, 120),
      `${safeStem}.pdf`,
      filename,
      'application/pdf',
      buffer.length,
      'pdf',
      JSON.stringify(Array.isArray(tags) ? tags : ['imported']),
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

  db.prepare('UPDATE assets SET name = ?, tags_json = ? WHERE id = ?').run(name, tagsJson, req.params.id);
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
  const filePath = path.join(UPLOADS_DIR, existing.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  res.status(204).end();
});
