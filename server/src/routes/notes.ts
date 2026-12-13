import { Router } from 'express';
import crypto from 'node:crypto';
import { db, nowIso } from '../db.js';
import type { ResearchNote } from '../../../shared/types.js';

export const notesRouter = Router();

interface NoteRow {
  id: string;
  project_id: string;
  reference_id: string | null;
  title: string;
  content: string;
  pinned: number;
  created_at: string;
  updated_at: string;
}

function mapNote(row: NoteRow): ResearchNote {
  return {
    id: row.id,
    projectId: row.project_id,
    referenceId: row.reference_id,
    title: row.title,
    content: row.content,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

notesRouter.get('/', (req, res) => {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : '';
  const rows = (
    projectId
      ? db.prepare('SELECT * FROM notes WHERE project_id = ? ORDER BY pinned DESC, updated_at DESC').all(projectId)
      : db.prepare('SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC').all()
  ) as NoteRow[];
  res.json(rows.map(mapNote));
});

notesRouter.post('/', (req, res) => {
  const { projectId, referenceId = null, title = 'Untitled Note', content = '' } = req.body ?? {};
  if (!projectId) {
    res.status(400).json({ error: 'projectId is required' });
    return;
  }
  const id = crypto.randomUUID();
  const now = nowIso();
  db.prepare(
    `INSERT INTO notes (id, project_id, reference_id, title, content, pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(id, String(projectId), referenceId || null, String(title).trim() || 'Untitled Note', String(content), now, now);

  const row = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as NoteRow;
  res.status(201).json(mapNote(row));
});

notesRouter.patch('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM notes WHERE id = ?').get(req.params.id) as NoteRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Note not found' });
    return;
  }
  const title = typeof req.body?.title === 'string' ? req.body.title : existing.title;
  const content = typeof req.body?.content === 'string' ? req.body.content : existing.content;
  const pinned = typeof req.body?.pinned === 'boolean' ? (req.body.pinned ? 1 : 0) : existing.pinned;
  const referenceId =
    req.body?.referenceId !== undefined ? (req.body.referenceId || null) : existing.reference_id;
  const now = nowIso();

  db.prepare('UPDATE notes SET title = ?, content = ?, pinned = ?, reference_id = ?, updated_at = ? WHERE id = ?').run(
    title,
    content,
    pinned,
    referenceId,
    now,
    req.params.id
  );
  const updated = db.prepare('SELECT * FROM notes WHERE id = ?').get(req.params.id) as NoteRow;
  res.json(mapNote(updated));
});

notesRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM notes WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Note not found' });
    return;
  }
  res.status(204).end();
});
