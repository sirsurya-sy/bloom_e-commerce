import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createApiApp, type CreateAppDeps } from './app.js';

export function createNodeFullstackApp(deps: CreateAppDeps & { uploadsRoot?: string; publicRoot?: string }) {
  const root = new Hono();
  const apiApp = createApiApp(deps);

  root.route('/', apiApp);
  if (deps.uploadsRoot) {
    root.use('/uploads/*', serveStatic({ root: deps.uploadsRoot }));
  }
  root.use('/*', serveStatic({ root: deps.publicRoot ?? './public' }));

  return root;
}
