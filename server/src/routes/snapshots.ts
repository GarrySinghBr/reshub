import { Router } from 'express';
import crypto from 'node:crypto';
import { db, nowIso } from '../db.js';
import type { DocumentRecord, DocumentSnapshot, EditorMode } from '../../../shared/types.js';

export const snapshotsRouter = Router();

interface SnapshotRow {
  id: string;
  document_id: string;
  label: string;
  mode: EditorMode;
  prose_content: string;
  latex_content: string;
  word_count: number;
  created_at: string;
}

function mapSnapshot(row: SnapshotRow): DocumentSnapshot {
  return {
    id: row.id,
    documentId: row.document_id,
    label: row.label,
    mode: row.mode,
    proseContent: row.prose_content,
    latexContent: row.latex_content,
    wordCount: row.word_count,
    createdAt: row.created_at,
  };
}

snapshotsRouter.get('/', (req, res) => {
  const documentId = typeof req.query.documentId === 'string' ? req.query.documentId : '';
  if (!documentId) {
    res.status(400).json({ error: 'documentId is required' });
    return;
  }
  const rows = db
    .prepare('SELECT * FROM snapshots WHERE document_id = ? ORDER BY created_at DESC')
    .all(documentId) as SnapshotRow[];
  res.json(rows.map(mapSnapshot));
});

snapshotsRouter.post('/', (req, res) => {
  const { documentId, label = 'Checkpoint' } = req.body ?? {};
  if (!documentId) {
    res.status(400).json({ error: 'documentId is required' });
    return;
  }
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId) as
    | {
        id: string;
        mode: EditorMode;
        prose_content: string;
        latex_content: string;
        word_count: number;
      }
    | undefined;
  if (!doc) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const id = crypto.randomUUID();
  const now = nowIso();
  db.prepare(
    `INSERT INTO snapshots (id, document_id, label, mode, prose_content, latex_content, word_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, doc.id, String(label).trim() || 'Checkpoint', doc.mode, doc.prose_content, doc.latex_content, doc.word_count, now);

  const row = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(id) as SnapshotRow;
  res.status(201).json(mapSnapshot(row));
});

snapshotsRouter.post('/:id/restore', (req, res) => {
  const snap = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(req.params.id) as SnapshotRow | undefined;
  if (!snap) {
    res.status(404).json({ error: 'Snapshot not found' });
    return;
  }

  const now = nowIso();
  db.prepare(
    `UPDATE documents
     SET mode = ?, prose_content = ?, latex_content = ?, word_count = ?, updated_at = ?
     WHERE id = ?`
  ).run(snap.mode, snap.prose_content, snap.latex_content, snap.word_count, now, snap.document_id);

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(snap.document_id) as {
    id: string;
    project_id: string;
    title: string;
    mode: EditorMode;
    prose_content: string;
    latex_content: string;
    layout: DocumentRecord['layout'];
    citation_style: DocumentRecord['citationStyle'];
    word_count: number;
    created_at: string;
    updated_at: string;
  };

  const doc: DocumentRecord = {
    id: updated.id,
    projectId: updated.project_id,
    title: updated.title,
    mode: updated.mode,
    proseContent: updated.prose_content,
    latexContent: updated.latex_content,
    layout: updated.layout,
    citationStyle: updated.citation_style,
    wordCount: updated.word_count,
    createdAt: updated.created_at,
    updatedAt: updated.updated_at,
  };
  res.json(doc);
});

snapshotsRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM snapshots WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Snapshot not found' });
    return;
  }
  res.status(204).end();
});
