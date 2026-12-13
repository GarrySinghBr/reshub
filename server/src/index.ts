import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { getUploadsRoot, restoreSavedWorkspaceOnBoot } from './db.js';
import { workspaceRouter } from './routes/workspace.js';
import { projectsRouter } from './routes/projects.js';
import { documentsRouter } from './routes/documents.js';
import { referencesRouter } from './routes/references.js';
import { discoverRouter } from './routes/discover.js';
import { assetsRouter } from './routes/assets.js';
import { notesRouter } from './routes/notes.js';
import { snapshotsRouter } from './routes/snapshots.js';

export function createApp(staticDir?: string): express.Express {
  restoreSavedWorkspaceOnBoot();

  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  // Dynamically serve files from whichever research folder is currently connected
  app.use('/uploads', (req, res, next) => {
    const root = getUploadsRoot();
    const rel = decodeURIComponent(req.path).replace(/^\/+/, '');
    const resolved = path.resolve(root, rel);
    if (!resolved.startsWith(path.resolve(root)) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.sendFile(resolved, (err) => {
      if (err) next();
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'reshub',
      embedded: process.env.RESHUB_EMBEDDED === '1',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/workspace', workspaceRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/documents', documentsRouter);
  app.use('/api/references', referencesRouter);
  app.use('/api/discover', discoverRouter);
  app.use('/api/assets', assetsRouter);
  app.use('/api/notes', notesRouter);
  app.use('/api/snapshots', snapshotsRouter);

  const clientDist =
    staticDir || (process.env.NODE_ENV === 'production' ? path.resolve(process.cwd(), 'dist/client') : undefined);

  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}

export interface StartedServer {
  server: http.Server;
  port: number;
  close: () => Promise<void>;
}

export async function startServer(options?: {
  port?: number;
  host?: string;
  staticDir?: string;
}): Promise<StartedServer> {
  const app = createApp(options?.staticDir);
  const port = options?.port ?? (Number(process.env.PORT) || 3001);
  const host = options?.host ?? '127.0.0.1';

  return new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => {
      const addr = server.address() as AddressInfo;
      const boundPort = addr.port;
      console.log(`ResHub API listening on http://${host}:${boundPort}`);
      resolve({
        server,
        port: boundPort,
        close: () =>
          new Promise<void>((resClose, rejClose) => {
            server.close((err) => (err ? rejClose(err) : resClose()));
          }),
      });
    });
    server.on('error', reject);
  });
}

if (process.env.RESHUB_EMBEDDED !== '1') {
  startServer().catch((err) => {
    console.error('Failed to start ResHub API:', err);
    process.exit(1);
  });
}
