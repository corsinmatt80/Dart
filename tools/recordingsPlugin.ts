import { promises as fs } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Plugin } from 'vite';

const FILE = /^\/([\w-]{1,60})\/([\w-]{1,60})\.(jpg|json)$/;
const MAX_BYTES = 30 * 1024 * 1024;

/**
 * Nimmt Testaufnahmen vom Handy entgegen und legt sie unter `training-data/` ab.
 * Läuft nur im Entwicklungsserver, nie auf der veröffentlichten Seite.
 */
export function recordingsPlugin(): Plugin {
  let root = '';

  async function list() {
    const result: unknown[] = [];
    const sessions = await fs.readdir(root, { withFileTypes: true }).catch(() => []);
    for (const session of sessions.filter((s) => s.isDirectory())) {
      const files = await fs.readdir(path.join(root, session.name));
      for (const file of files.filter((f) => f.endsWith('.json')).sort()) {
        try {
          result.push(JSON.parse(await fs.readFile(path.join(root, session.name, file), 'utf8')));
        } catch {
          console.warn(`Aufnahme nicht lesbar: ${session.name}/${file}`);
        }
      }
    }
    return result;
  }

  async function readBody(req: IncomingMessage): Promise<Buffer | null> {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BYTES) return null;
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const end = (status: number, body = '') => {
      res.statusCode = status;
      res.end(body);
    };
    // Andere Webseiten dürfen hier nichts lesen oder ablegen
    const { origin } = req.headers;
    // Über https spricht Vite HTTP/2, dort heisst der Host-Header `:authority`
    const host = req.headers[':authority'] ?? req.headers.host;
    if (origin && new URL(origin).host !== host) return end(403);

    const url = (req.url ?? '/').split('?')[0];
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET' && (url === '/' || url === '')) {
      res.setHeader('Content-Type', 'application/json');
      return end(200, JSON.stringify(await list()));
    }
    const match = FILE.exec(url);
    if (!match) return end(404);
    const [, session, id, extension] = match;
    const file = path.join(root, session, `${id}.${extension}`);

    if (req.method === 'GET') {
      const data = await fs.readFile(file).catch(() => null);
      if (!data) return end(404);
      res.setHeader('Content-Type', extension === 'jpg' ? 'image/jpeg' : 'application/json');
      res.end(data);
      return;
    }
    if (req.method === 'PUT') {
      const body = await readBody(req);
      if (!body) return end(413);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, body);
      return end(204);
    }
    return end(405);
  }

  return {
    name: 'dart-aufnahmen',
    apply: 'serve',
    configResolved(config) {
      root = path.join(config.root, 'training-data');
    },
    configureServer(server) {
      server.middlewares.use('/__aufnahmen', (req, res) => {
        handle(req, res).catch((err) => {
          console.error('Aufnahme-Fehler:', err);
          res.statusCode = 500;
          res.end();
        });
      });
    },
  };
}
