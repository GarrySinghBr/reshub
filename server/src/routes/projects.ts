import { Router } from 'express';
import crypto from 'node:crypto';
import { db, nowIso } from '../db.js';
import { seedProjectFromTemplate, type ProjectTemplateId } from '../seed.js';
import type { Project } from '../../../shared/types.js';

export const projectsRouter = Router();

interface ProjectRow {
  id: string;
  name: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

projectsRouter.get('/', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM projects ORDER BY updated_at DESC')
    .all() as ProjectRow[];
  res.json(rows.map(mapProject));
});

projectsRouter.post('/', (req, res) => {
  const { name, description = '', color = '#748FFC', template = 'paper-kit' } = req.body ?? {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Project name is required' });
    return;
  }
  const id = crypto.randomUUID();
  const now = nowIso();
  db.prepare(
    'INSERT INTO projects (id, name, description, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, name.trim(), String(description).trim(), String(color), now, now);

  const validTemplates: ProjectTemplateId[] = ['paper-kit', 'lit-review-kit', 'experiment-kit', 'blank'];
  const chosenTemplate: ProjectTemplateId = validTemplates.includes(template) ? template : 'paper-kit';
  seedProjectFromTemplate(id, name.trim(), chosenTemplate);

  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow;
  res.status(201).json(mapProject(row));
});

projectsRouter.patch('/:id', (req, res) => {
  const existing = db
    .prepare('SELECT * FROM projects WHERE id = ?')
    .get(req.params.id) as ProjectRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : existing.name;
  const description = typeof req.body?.description === 'string' ? req.body.description : existing.description;
  const color = typeof req.body?.color === 'string' ? req.body.color : existing.color;
  const now = nowIso();

  db.prepare('UPDATE projects SET name = ?, description = ?, color = ?, updated_at = ? WHERE id = ?').run(
    name,
    description,
    color,
    now,
    req.params.id
  );
  const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as ProjectRow;
  res.json(mapProject(updated));
});

projectsRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.status(204).end();
});
