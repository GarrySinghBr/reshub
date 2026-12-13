import { Router } from 'express';
import crypto from 'node:crypto';
import { db, nowIso, syncDocumentFileOnDisk } from '../db.js';
import type { DocumentRecord, EditorMode, DocumentLayout, CitationStyle } from '../../../shared/types.js';

export const documentsRouter = Router();

interface DocumentRow {
  id: string;
  project_id: string;
  title: string;
  file_path: string;
  mode: EditorMode;
  prose_content: string;
  latex_content: string;
  layout: DocumentLayout;
  citation_style: CitationStyle;
  word_count: number;
  created_at: string;
  updated_at: string;
}

function mapDocument(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    filePath: row.file_path,
    mode: row.mode,
    proseContent: row.prose_content,
    latexContent: row.latex_content,
    layout: row.layout,
    citationStyle: row.citation_style,
    wordCount: row.word_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

documentsRouter.get('/', (req, res) => {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
  const rows = (
    projectId
      ? db.prepare('SELECT * FROM documents WHERE project_id = ? ORDER BY updated_at DESC').all(projectId)
      : db.prepare('SELECT * FROM documents ORDER BY updated_at DESC').all()
  ) as DocumentRow[];
  res.json(rows.map(mapDocument));
});

documentsRouter.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as DocumentRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  res.json(mapDocument(row));
});

documentsRouter.post('/', (req, res) => {
  const {
    projectId,
    title = 'Untitled Document',
    mode = 'prose',
    proseContent = '',
    latexContent = '',
    layout = 'single',
    citationStyle = 'ieee',
    wordCount = 0,
  } = req.body ?? {};

  if (!projectId || typeof projectId !== 'string') {
    res.status(400).json({ error: 'projectId is required' });
    return;
  }

  const id = crypto.randomUUID();
  const now = nowIso();
  const safeTitle = String(title).trim() || 'Untitled Document';
  const filePath = syncDocumentFileOnDisk({
    title: safeTitle,
    mode,
    proseContent: String(proseContent),
    latexContent: String(latexContent),
  });
  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    projectId,
    safeTitle,
    filePath,
    mode,
    String(proseContent),
    String(latexContent),
    layout,
    citationStyle,
    Number(wordCount) || 0,
    now,
    now
  );

  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
  const row = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as DocumentRow;
  res.status(201).json(mapDocument(row));
});

documentsRouter.patch('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as DocumentRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  const title = typeof req.body?.title === 'string' ? req.body.title : existing.title;
  const mode = typeof req.body?.mode === 'string' ? req.body.mode : existing.mode;
  const proseContent = typeof req.body?.proseContent === 'string' ? req.body.proseContent : existing.prose_content;
  const latexContent = typeof req.body?.latexContent === 'string' ? req.body.latexContent : existing.latex_content;
  const layout = typeof req.body?.layout === 'string' ? req.body.layout : existing.layout;
  const citationStyle = typeof req.body?.citationStyle === 'string' ? req.body.citationStyle : existing.citation_style;
  const wordCount = typeof req.body?.wordCount === 'number' ? req.body.wordCount : existing.word_count;
  const now = nowIso();

  const filePath = syncDocumentFileOnDisk({
    title,
    mode,
    proseContent,
    latexContent,
    filePath: existing.file_path,
  });

  db.prepare(
    `UPDATE documents
     SET title = ?, file_path = ?, mode = ?, prose_content = ?, latex_content = ?, layout = ?, citation_style = ?, word_count = ?, updated_at = ?
     WHERE id = ?`
  ).run(title, filePath, mode, proseContent, latexContent, layout, citationStyle, wordCount, now, req.params.id);

  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, existing.project_id);
  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id) as DocumentRow;
  res.json(mapDocument(updated));
});

documentsRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  res.status(204).end();
});
