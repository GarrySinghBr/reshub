import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { initSchema, UPLOADS_DIR } from './db.js';
import { seedDefaultWorkspaceIfEmpty } from './seed.js';
import { projectsRouter } from './routes/projects.js';
import { documentsRouter } from './routes/documents.js';
import { referencesRouter } from './routes/references.js';
import { discoverRouter } from './routes/discover.js';
import { assetsRouter } from './routes/assets.js';
import { notesRouter } from './routes/notes.js';
import { snapshotsRouter } from './routes/snapshots.js';

initSchema();
seedDefaultWorkspaceIfEmpty();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'reshub', timestamp: new Date().toISOString() });
});

app.use('/api/projects', projectsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/references', referencesRouter);
app.use('/api/discover', discoverRouter);
app.use('/api/assets', assetsRouter);
app.use('/api/notes', notesRouter);
app.use('/api/snapshots', snapshotsRouter);

if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(process.cwd(), 'dist/client');
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`ResHub API listening on http://localhost:${PORT}`);
});
