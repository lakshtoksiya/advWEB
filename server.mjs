import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, 'assets');
const CONTENT_FILE = path.join(__dirname, 'content.json');
const ENQUIRIES_FILE = path.join(__dirname, 'enquiries.json');
const CONFIG_FILE = path.join(__dirname, 'admin-config.json');
const PORT = 4173;
const MAX_JSON_BYTES = 14 * 1024 * 1024; // 14 MB (supports base64 image upload)
const DEFAULT_PASSCODE = 'divya2026';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// Active in-memory admin tokens (cleared on restart)
const activeTokens = new Set();

function hashPasscode(code, salt) {
  return crypto.scryptSync(String(code), salt, 32).toString('hex');
}

function ensureConfig() {
  if (!fs.existsSync(CONFIG_FILE)) {
    const salt = crypto.randomBytes(16).toString('hex');
    const cfg = { salt, hash: hashPasscode(DEFAULT_PASSCODE, salt) };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
  }
  return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
}

function verifyPasscode(code) {
  const cfg = ensureConfig();
  const actual = Buffer.from(hashPasscode(code, cfg.salt), 'hex');
  const expected = Buffer.from(cfg.hash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function isAuthorized(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return false;
  const token = auth.slice(7).trim();
  return activeTokens.has(token);
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function ensureAssetsDir() {
  if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });
}

const server = http.createServer(async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  const rawPath = decodeURIComponent((req.url || '/').split('?')[0]);

  try {
    // -------------------------------------------------------------
    // RESTful Read Endpoints for Individual Portfolio Sections
    // -------------------------------------------------------------
    const readContent = () => {
      if (!fs.existsSync(CONTENT_FILE)) return null;
      return JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'));
    };

    if (rawPath === '/api/content' && method === 'GET') {
      const data = readContent();
      if (!data) return sendJson(res, 404, { error: 'content.json not found' });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(data, null, 2));
      return;
    }

    if (method === 'GET' && rawPath.startsWith('/api/') && rawPath !== '/api/session') {
      const data = readContent();
      if (!data) return sendJson(res, 404, { error: 'content.json not found' });

      const cleanApi = rawPath.replace(/\/+$/, '');
      const resourceMap = {
        '/api/profile': () => ({
          honorific: data.honorific,
          fullName: data.fullName,
          displayName: data.displayName,
          monogram: data.monogram,
          designation: data.designation,
          qualifications: data.qualifications,
          enrollmentNo: data.enrollmentNo,
          tagline: data.tagline,
          portraitUrl: data.portraitUrl,
          highlights: data.highlights,
        }),
        '/api/about': () => ({
          aboutHeading: data.aboutHeading,
          aboutParagraphs: data.aboutParagraphs,
          arenaValue: data.arenaValue,
          location: data.location,
          credentials: data.credentials,
          skills: data.skills,
        }),
        '/api/chronicle': () => data.chronicle || [],
        '/api/lok-adalat': () => data.lokAdalat || {},
        '/api/marriages': () => data.marriages || {},
        '/api/licenses': () => data.certificateSection || {},
        '/api/practice-areas': () => data.practiceAreas || [],
        '/api/honours': () => data.proBono || [],
        '/api/press': () => data.pressSection || {},
        '/api/contact': () => data.contact || {},
      };

      if (resourceMap[cleanApi]) {
        return sendJson(res, 200, resourceMap[cleanApi]());
      }

      const singlePractice = cleanApi.match(/^\/api\/practice-areas\/([a-z0-9-]+)$/i);
      if (singlePractice) {
        const found = (data.practiceAreas || []).find((a) => a.id === singlePractice[1]);
        if (!found) return sendJson(res, 404, { error: 'Practice area not found' });
        return sendJson(res, 200, found);
      }
    }

    if (rawPath === '/api/login' && method === 'POST') {
      const body = await readJsonBody(req);
      if (!verifyPasscode(body.passcode || '')) {
        return sendJson(res, 401, { error: 'Incorrect passcode' });
      }
      const token = crypto.randomBytes(24).toString('hex');
      activeTokens.add(token);
      return sendJson(res, 200, { token });
    }

    if (rawPath === '/api/logout' && method === 'POST') {
      const auth = req.headers.authorization || '';
      if (auth.startsWith('Bearer ')) activeTokens.delete(auth.slice(7).trim());
      return sendJson(res, 200, { ok: true });
    }

    if (rawPath === '/api/session' && method === 'GET') {
      return sendJson(res, 200, { authenticated: isAuthorized(req) });
    }

    if (rawPath === '/api/content' && method === 'POST') {
      if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      if (!body || typeof body !== 'object' || !body.fullName) {
        return sendJson(res, 400, { error: 'Invalid content payload' });
      }
      const tmp = `${CONTENT_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(body, null, 2), 'utf8');
      fs.renameSync(tmp, CONTENT_FILE);
      return sendJson(res, 200, { ok: true });
    }

    if (rawPath === '/api/upload' && method === 'POST') {
      if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      const dataUrl = String(body.dataUrl || '');
      const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
      if (!match) {
        return sendJson(res, 400, { error: 'Only JPG, PNG, or WEBP images are supported.' });
      }
      const mime = match[1].toLowerCase();
      const ext = EXT_BY_MIME[mime] || '.jpg';
      const base = String(body.label || 'photo')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 28) || 'photo';
      const filename = `${base}-${Date.now()}${ext}`;
      ensureAssetsDir();
      const buf = Buffer.from(match[2], 'base64');
      if (buf.length > 10 * 1024 * 1024) {
        return sendJson(res, 413, { error: 'Image must be under 10 MB.' });
      }
      fs.writeFileSync(path.join(ASSETS_DIR, filename), buf);
      return sendJson(res, 200, { path: `./assets/${filename}`, filename });
    }

    if (rawPath === '/api/enquiries' && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim().slice(0, 120) || 'Visitor';
      const email = String(body.email || '').trim().slice(0, 160);
      const matter = String(body.matter || 'General Consultation').trim().slice(0, 120);
      const summary = String(body.summary || '').trim().slice(0, 3000);
      const source = body.source === 'whatsapp_modal' ? 'whatsapp_modal' : 'form';

      if (!summary && !email) {
        return sendJson(res, 400, { error: 'Please include an email or summary.' });
      }

      const list = fs.existsSync(ENQUIRIES_FILE)
        ? JSON.parse(fs.readFileSync(ENQUIRIES_FILE, 'utf8') || '[]')
        : [];
      const entry = {
        id: crypto.randomUUID(),
        name,
        email,
        matter,
        summary,
        source,
        status: 'new',
        created_at: new Date().toISOString(),
      };
      list.unshift(entry);
      const tmp = `${ENQUIRIES_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
      fs.renameSync(tmp, ENQUIRIES_FILE);
      return sendJson(res, 201, { ok: true, id: entry.id });
    }

    if (rawPath === '/api/enquiries' && method === 'GET') {
      if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const list = fs.existsSync(ENQUIRIES_FILE)
        ? JSON.parse(fs.readFileSync(ENQUIRIES_FILE, 'utf8') || '[]')
        : [];
      return sendJson(res, 200, list);
    }

    const enquiryIdMatch = rawPath.match(/^\/api\/enquiries\/([a-z0-9-]+)$/i);
    if (enquiryIdMatch && method === 'PATCH') {
      if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      const nextStatus = ['new', 'read', 'replied'].includes(body.status) ? body.status : 'read';
      const list = fs.existsSync(ENQUIRIES_FILE)
        ? JSON.parse(fs.readFileSync(ENQUIRIES_FILE, 'utf8') || '[]')
        : [];
      const idx = list.findIndex((item) => item.id === enquiryIdMatch[1]);
      if (idx === -1) return sendJson(res, 404, { error: 'Enquiry not found' });
      list[idx].status = nextStatus;
      const tmp = `${ENQUIRIES_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
      fs.renameSync(tmp, ENQUIRIES_FILE);
      return sendJson(res, 200, list[idx]);
    }

    if (enquiryIdMatch && method === 'DELETE') {
      if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const list = fs.existsSync(ENQUIRIES_FILE)
        ? JSON.parse(fs.readFileSync(ENQUIRIES_FILE, 'utf8') || '[]')
        : [];
      const next = list.filter((item) => item.id !== enquiryIdMatch[1]);
      const tmp = `${ENQUIRIES_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
      fs.renameSync(tmp, ENQUIRIES_FILE);
      return sendJson(res, 200, { ok: true });
    }

    if (rawPath === '/api/change-passcode' && method === 'POST') {
      if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      const current = String(body.currentPasscode || '');
      const next = String(body.newPasscode || '').trim();
      if (!verifyPasscode(current)) {
        return sendJson(res, 401, { error: 'Current passcode is incorrect.' });
      }
      if (next.length < 4) {
        return sendJson(res, 400, { error: 'New passcode must be at least 4 characters.' });
      }
      const salt = crypto.randomBytes(16).toString('hex');
      fs.writeFileSync(
        CONFIG_FILE,
        JSON.stringify({ salt, hash: hashPasscode(next, salt) }, null, 2),
        'utf8'
      );
      return sendJson(res, 200, { ok: true });
    }

    // -------------------------------------------------------------
    // Static File & RESTful SPA Section Route Serving
    // -------------------------------------------------------------
    const SPA_ROUTES = new Set([
      '',
      '/',
      'about',
      'chronicle',
      'lok-adalat',
      'marriages',
      'licenses-degrees',
      'credentials',
      'practice-areas',
      'chambers',
      'contact',
    ]);

    let relative = rawPath.replace(/^[/\\]+/, '').replace(/\/+$/, '');
    if (SPA_ROUTES.has(relative)) relative = 'index.html';
    if (relative === 'admin') relative = 'admin.html';

    let filePath = path.resolve(__dirname, relative);
    if (!filePath.startsWith(__dirname)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    // Prevent serving private config or enquiry files publicly
    const baseName = path.basename(filePath);
    if (baseName === 'admin-config.json' || baseName === 'enquiries.json') {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stat) => {
      if (!err && stat.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      fs.stat(filePath, (err2, stat2) => {
        if (err2 || !stat2.isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(`Not found: ${rawPath}`);
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      });
    });
  } catch (err) {
    if (err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Payload too large (max 10 MB image).' });
    }
    if (err.message === 'INVALID_JSON') {
      return sendJson(res, 400, { error: 'Invalid JSON request.' });
    }
    console.error('Server error:', err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

ensureConfig();
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Advocate portfolio live at http://localhost:${PORT}/`);
  console.log(`Admin portal live at       http://localhost:${PORT}/admin`);
});
