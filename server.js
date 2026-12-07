const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const APP_FILES_DIR = path.join(UPLOADS_DIR, 'apps');
const ICON_FILES_DIR = path.join(UPLOADS_DIR, 'icons');

const APPS_FILE = path.join(DATA_DIR, 'apps.json');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
  '.exe': 'application/vnd.microsoft.portable-executable',
  '.msi': 'application/x-msi',
  '.dmg': 'application/x-apple-diskimage',
  '.zip': 'application/zip',
  '.pdf': 'application/pdf',
};

const sessions = new Map();

function ensureDirectories() {
  for (const dir of [DATA_DIR, UPLOADS_DIR, APP_FILES_DIR, ICON_FILES_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function hashPin(pin) {
  return crypto.createHash('sha256').update(String(pin)).digest('hex');
}

function loadConfig() {
  const defaultPin = process.env.ADMIN_PIN || 'admin123';
  if (!fs.existsSync(CONFIG_FILE)) {
    const initial = {
      storeName: 'JPS Studio',
      storeTagline: 'Discover, download, and launch curated apps directly.',
      adminPinHash: hashPin(defaultPin),
      usingDefaultPin: !process.env.ADMIN_PIN,
    };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    if (process.env.ADMIN_PIN) {
      parsed.adminPinHash = hashPin(process.env.ADMIN_PIN);
      parsed.usingDefaultPin = false;
    }
    return parsed;
  } catch {
    return {
      storeName: 'JPS Studio',
      storeTagline: 'Discover, download, and launch curated apps directly.',
      adminPinHash: hashPin(defaultPin),
      usingDefaultPin: true,
    };
  }
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
}

function createSampleWebAppHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FocusPulse - Interactive Mini Web App</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at top, #182038, #090b10 70%);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: rgba(20, 26, 42, 0.9);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 20px;
      padding: 32px;
      text-align: center;
      box-shadow: 0 24px 60px rgba(0,0,0,0.5);
    }
    h1 { font-size: 1.5rem; margin-bottom: 6px; }
    p { color: #94a3b8; font-size: 0.9rem; margin-bottom: 24px; }
    .timer {
      font-size: 4rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -2px;
      margin: 16px 0 28px;
      background: linear-gradient(135deg, #818cf8, #22d3ee);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .actions { display: flex; gap: 10px; justify-content: center; }
    button {
      border: none;
      border-radius: 12px;
      padding: 12px 22px;
      font-size: 0.95rem;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.15s ease, opacity 0.15s ease;
    }
    button:hover { transform: translateY(-1px); opacity: 0.95; }
    .primary { background: linear-gradient(135deg, #6366f1, #06b6d4); color: #fff; }
    .secondary { background: rgba(255,255,255,0.08); color: #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>FocusPulse Timer</h1>
    <p>Installed &amp; launched directly from JPS Studio</p>
    <div class="timer" id="display">25:00</div>
    <div class="actions">
      <button class="primary" id="toggleBtn">Start Focus</button>
      <button class="secondary" id="resetBtn">Reset</button>
    </div>
  </div>
  <script>
    let seconds = 25 * 60;
    let timer = null;
    const display = document.getElementById('display');
    const toggleBtn = document.getElementById('toggleBtn');
    const resetBtn = document.getElementById('resetBtn');
    function render() {
      const m = String(Math.floor(seconds / 60)).padStart(2, '0');
      const s = String(seconds % 60).padStart(2, '0');
      display.textContent = m + ':' + s;
    }
    toggleBtn.onclick = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
        toggleBtn.textContent = 'Resume';
      } else {
        toggleBtn.textContent = 'Pause';
        timer = setInterval(() => {
          if (seconds > 0) { seconds--; render(); }
          else { clearInterval(timer); timer = null; toggleBtn.textContent = 'Done!'; }
        }, 1000);
      }
    };
    resetBtn.onclick = () => {
      clearInterval(timer);
      timer = null;
      seconds = 25 * 60;
      toggleBtn.textContent = 'Start Focus';
      render();
    };
  </script>
</body>
</html>`;
}

function seedInitialApps() {
  if (fs.existsSync(APPS_FILE)) return;

  const focusHtmlPath = path.join(APP_FILES_DIR, 'sample-focuspulse-v1.2.0.html');
  const focusHtml = createSampleWebAppHtml();
  fs.writeFileSync(focusHtmlPath, focusHtml, 'utf8');

  const noteZipPath = path.join(APP_FILES_DIR, 'sample-quicknotes-desktop.txt');
  fs.writeFileSync(
    noteZipPath,
    'QuickNotes Desktop Package Placeholder\nReplace this sample app with your own .exe, .apk, or .zip build from the Developer Dashboard!',
    'utf8'
  );

  const droidKitPath = path.join(APP_FILES_DIR, 'sample-droidkit-cleaner.txt');
  fs.writeFileSync(
    droidKitPath,
    'DroidKit Android Utility Placeholder\nUpload your real .apk file in the Developer Dashboard to publish it for users.',
    'utf8'
  );

  const now = new Date().toISOString();
  const sampleApps = [
    {
      id: 'app-focuspulse',
      name: 'FocusPulse Timer',
      tagline: 'Minimalist Pomodoro & deep work timer — launch in browser or download offline',
      description:
        'FocusPulse is a distraction-free productivity timer built for creators and developers. You can launch and use it right inside your browser or download the standalone HTML app to run offline anywhere.',
      developer: 'JPS Studio',
      category: 'Productivity',
      platform: 'Web App',
      version: '1.2.0',
      changelog: 'Added sleek gradient timer display, pause/resume controls, and offline single-file bundle.',
      status: 'published',
      featured: true,
      accentColor: '#6366f1',
      iconPath: null,
      fileName: 'FocusPulse-v1.2.0.html',
      storedFileName: 'sample-focuspulse-v1.2.0.html',
      fileSize: Buffer.byteLength(focusHtml, 'utf8'),
      sha256: crypto.createHash('sha256').update(focusHtml).digest('hex'),
      webUrl: '',
      downloads: 428,
      reviews: [
        { author: 'Aarav', rating: 5, comment: 'Super clean and launches instantaneously!', createdAt: now },
        { author: 'Meera', rating: 5, comment: 'Love that I can download the single HTML file too.', createdAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'app-quicknotes',
      name: 'QuickNotes Pro',
      tagline: 'Fast markdown scratchpad and code snippet organizer for Windows',
      description:
        'Organize ideas, snippets, and daily checklists with instant keyboard shortcuts and local-first storage. Replace this demo entry with your own Windows (.exe / .msi) or cross-platform build anytime.',
      developer: 'Indigo Labs',
      category: 'Utilities',
      platform: 'Windows',
      version: '2.4.1',
      changelog: 'Improved dark mode contrast and faster startup speed.',
      status: 'published',
      featured: false,
      accentColor: '#06b6d4',
      iconPath: null,
      fileName: 'QuickNotes-Pro-Setup-2.4.1.txt',
      storedFileName: 'sample-quicknotes-desktop.txt',
      fileSize: fs.statSync(noteZipPath).size,
      sha256: crypto.createHash('sha256').update(fs.readFileSync(noteZipPath)).digest('hex'),
      webUrl: '',
      downloads: 194,
      reviews: [
        { author: 'Rohan', rating: 4, comment: 'Lightweight and quick setup.', createdAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'app-droidkit',
      name: 'DroidKit Utility',
      tagline: 'One-tap APK installer helper and device storage analyzer for Android',
      description:
        'Inspect storage usage, clean residual cache, and manage sideloaded APKs safely. Upload your real .apk package from the Developer Dashboard to let Android visitors install directly.',
      developer: 'ByteCraft Mobile',
      category: 'Developer Tools',
      platform: 'Android',
      version: '1.0.8',
      changelog: 'Initial public release with Android 14+ support.',
      status: 'published',
      featured: false,
      accentColor: '#10b981',
      iconPath: null,
      fileName: 'DroidKit-v1.0.8-demo.txt',
      storedFileName: 'sample-droidkit-cleaner.txt',
      fileSize: fs.statSync(droidKitPath).size,
      sha256: crypto.createHash('sha256').update(fs.readFileSync(droidKitPath)).digest('hex'),
      webUrl: '',
      downloads: 312,
      reviews: [
        { author: 'Kabir', rating: 5, comment: 'Works smoothly on my Pixel.', createdAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  fs.writeFileSync(APPS_FILE, JSON.stringify(sampleApps, null, 2));
}

function readApps() {
  try {
    const raw = fs.readFileSync(APPS_FILE, 'utf8');
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeApps(apps) {
  fs.writeFileSync(APPS_FILE, JSON.stringify(apps, null, 2));
}

function sanitizeFilename(name) {
  const base = path.basename(String(name || 'file'));
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'app-file';
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function collectBody(req, maxBytes = MAX_UPLOAD_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      total += chunk.length;
      if (total > maxBytes) {
        aborted = true;
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });

    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!match) throw Object.assign(new Error('Missing multipart boundary'), { statusCode: 400 });
  const boundary = match[1] || match[2].trim();
  const boundaryBuf = Buffer.from(`--${boundary}`);

  const fields = {};
  const files = {};

  let pos = buffer.indexOf(boundaryBuf);
  if (pos === -1) return { fields, files };

  while (pos !== -1) {
    pos += boundaryBuf.length;
    // Check for closing boundary "--"
    if (buffer[pos] === 45 && buffer[pos + 1] === 45) break;
    // Skip CRLF after boundary
    if (buffer[pos] === 13 && buffer[pos + 1] === 10) pos += 2;
    else if (buffer[pos] === 10) pos += 1;

    const nextBoundary = buffer.indexOf(boundaryBuf, pos);
    if (nextBoundary === -1) break;

    const headerEnd = buffer.indexOf(Buffer.from('\r\n\r\n'), pos);
    if (headerEnd === -1 || headerEnd > nextBoundary) {
      pos = nextBoundary;
      continue;
    }

    const rawHeaders = buffer.subarray(pos, headerEnd).toString('utf8');
    let bodyEnd = nextBoundary;
    if (buffer[bodyEnd - 2] === 13 && buffer[bodyEnd - 1] === 10) {
      bodyEnd -= 2;
    } else if (buffer[bodyEnd - 1] === 10) {
      bodyEnd -= 1;
    }
    const body = buffer.subarray(headerEnd + 4, bodyEnd);

    const dispMatch = /Content-Disposition:\s*form-data;([^\r\n]+)/i.exec(rawHeaders);
    if (dispMatch) {
      const disp = dispMatch[1];
      const nameMatch = /name="([^"]+)"/i.exec(disp);
      const fileMatch = /filename="([^"]*)"/i.exec(disp);
      const typeMatch = /Content-Type:\s*([^\r\n]+)/i.exec(rawHeaders);

      if (nameMatch) {
        const fieldName = nameMatch[1];
        if (fileMatch) {
          if (fileMatch[1]) {
            files[fieldName] = {
              filename: fileMatch[1],
              contentType: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
              data: body,
            };
          }
        } else {
          fields[fieldName] = body.toString('utf8');
        }
      }
    }

    pos = nextBoundary;
  }

  return { fields, files };
}

function getSessionToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookieHeader = req.headers.cookie || '';
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === 'jps_studio_session') return decodeURIComponent(v.join('='));
  }
  return null;
}

function isAuthenticated(req) {
  const token = getSessionToken(req);
  if (!token) return false;
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function computeAppStats(app) {
  const reviews = Array.isArray(app.reviews) ? app.reviews : [];
  const reviewCount = reviews.length;
  const avgRating =
    reviewCount > 0
      ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1))
      : 0;
  const isHtmlBundle = Boolean(app.storedFileName && /\.html?$/i.test(app.storedFileName));
  return {
    ...app,
    reviewCount,
    avgRating,
    canLaunch: Boolean(app.webUrl || isHtmlBundle),
    launchUrl: app.webUrl || (isHtmlBundle ? `/apps-live/${encodeURIComponent(app.id)}` : null),
    downloadUrl: app.downloadUrl || (app.storedFileName ? `/api/download/${encodeURIComponent(app.id)}` : null),
    iconUrl: app.iconPath ? `/uploads/icons/${encodeURIComponent(app.iconPath)}` : null,
  };
}

function safeResolve(baseDir, requestedPath) {
  const safePath = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, '');
  const resolved = path.resolve(baseDir, safePath);
  if (!resolved.startsWith(path.resolve(baseDir))) return null;
  return resolved;
}

function serveStaticFile(res, filePath) {
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return false;
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
  });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

function removeFileIfExists(dir, filename) {
  if (!filename) return;
  const target = safeResolve(dir, filename);
  if (target && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch {
      // ignore cleanup error
    }
  }
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method.toUpperCase();

  // Public store info
  if (method === 'GET' && pathname === '/api/store') {
    const cfg = loadConfig();
    return sendJson(res, 200, {
      storeName: cfg.storeName || 'JPS Studio',
      storeTagline: cfg.storeTagline || 'Discover, download, and launch curated apps directly.',
      usingDefaultPin: Boolean(cfg.usingDefaultPin),
    });
  }

  // Auth: check session
  if (method === 'GET' && pathname === '/api/auth/session') {
    return sendJson(res, 200, { authenticated: isAuthenticated(req) });
  }

  // Auth: login
  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await collectBody(req, 1024 * 64);
    let parsed = {};
    try {
      parsed = JSON.parse(body.toString('utf8') || '{}');
    } catch {
      return sendError(res, 400, 'Invalid JSON body');
    }
    const cfg = loadConfig();
    if (hashPin(parsed.pin || '') !== cfg.adminPinHash) {
      return sendError(res, 401, 'Invalid Admin PIN');
    }
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, Date.now() + SESSION_TTL_MS);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': `jps_studio_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400`,
    });
    res.end(JSON.stringify({ authenticated: true, token }));
    return;
  }

  // Auth: logout
  if (method === 'POST' && pathname === '/api/auth/logout') {
    const token = getSessionToken(req);
    if (token) sessions.delete(token);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': 'jps_studio_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0',
    });
    res.end(JSON.stringify({ authenticated: false }));
    return;
  }

  // Auth / Store Settings update (Admin)
  if (method === 'PATCH' && pathname === '/api/settings') {
    if (!isAuthenticated(req)) return sendError(res, 401, 'Unauthorized');
    const body = await collectBody(req, 1024 * 64);
    let parsed = {};
    try {
      parsed = JSON.parse(body.toString('utf8') || '{}');
    } catch {
      return sendError(res, 400, 'Invalid JSON');
    }
    const cfg = loadConfig();
    if (typeof parsed.storeName === 'string' && parsed.storeName.trim()) {
      cfg.storeName = parsed.storeName.trim().slice(0, 40);
    }
    if (typeof parsed.storeTagline === 'string') {
      cfg.storeTagline = parsed.storeTagline.trim().slice(0, 140);
    }
    if (typeof parsed.newPin === 'string' && parsed.newPin.trim().length >= 4) {
      cfg.adminPinHash = hashPin(parsed.newPin.trim());
      cfg.usingDefaultPin = false;
    }
    saveConfig(cfg);
    return sendJson(res, 200, {
      storeName: cfg.storeName,
      storeTagline: cfg.storeTagline,
      usingDefaultPin: Boolean(cfg.usingDefaultPin),
    });
  }

  // Admin stats
  if (method === 'GET' && pathname === '/api/stats') {
    if (!isAuthenticated(req)) return sendError(res, 401, 'Unauthorized');
    const apps = readApps();
    const publishedCount = apps.filter((a) => a.status === 'published').length;
    const draftCount = apps.length - publishedCount;
    const totalDownloads = apps.reduce((sum, a) => sum + Number(a.downloads || 0), 0);
    const totalStorageBytes = apps.reduce((sum, a) => sum + Number(a.fileSize || 0), 0);
    const allReviews = apps.flatMap((a) => a.reviews || []);
    const avgRating =
      allReviews.length > 0
        ? Number((allReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / allReviews.length).toFixed(1))
        : 0;

    const categoryBreakdown = {};
    for (const app of apps) {
      const cat = app.category || 'Other';
      categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + Number(app.downloads || 0);
    }

    const topApps = [...apps]
      .sort((a, b) => Number(b.downloads || 0) - Number(a.downloads || 0))
      .slice(0, 5)
      .map((a) => ({ id: a.id, name: a.name, downloads: a.downloads || 0, platform: a.platform }));

    return sendJson(res, 200, {
      totalApps: apps.length,
      publishedCount,
      draftCount,
      totalDownloads,
      totalStorageBytes,
      avgRating,
      totalReviews: allReviews.length,
      categoryBreakdown,
      topApps,
    });
  }

  // List apps
  if (method === 'GET' && pathname === '/api/apps') {
    const includeDrafts = url.searchParams.get('includeDrafts') === 'true' && isAuthenticated(req);
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();
    const category = (url.searchParams.get('category') || '').trim();
    const platform = (url.searchParams.get('platform') || '').trim();
    const sort = (url.searchParams.get('sort') || 'popular').trim();

    let apps = readApps();
    if (!includeDrafts) {
      apps = apps.filter((a) => a.status === 'published');
    }
    if (category && category !== 'All') {
      apps = apps.filter((a) => a.category === category);
    }
    if (platform && platform !== 'All') {
      apps = apps.filter((a) => a.platform === platform || (Array.isArray(a.platforms) && a.platforms.includes(platform)));
    }
    if (search) {
      apps = apps.filter((a) =>
        [a.name, a.tagline, a.description, a.developer, a.category, a.platform]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(search))
      );
    }

    const enriched = apps.map(computeAppStats);
    if (sort === 'newest') {
      enriched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (sort === 'rating') {
      enriched.sort((a, b) => b.avgRating - a.avgRating || b.downloads - a.downloads);
    } else {
      enriched.sort((a, b) => Number(b.featured) - Number(a.featured) || b.downloads - a.downloads);
    }

    return sendJson(res, 200, { apps: enriched });
  }

  // Create & upload app (Admin)
  if (method === 'POST' && pathname === '/api/apps') {
    if (!isAuthenticated(req)) return sendError(res, 401, 'Unauthorized');
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      return sendError(res, 400, 'Expected multipart/form-data');
    }

    const body = await collectBody(req, MAX_UPLOAD_BYTES);
    const { fields, files } = parseMultipart(body, contentType);

    const name = (fields.name || '').trim();
    if (!name) return sendError(res, 400, 'App name is required');

    const appFile = files.appFile;
    const webUrl = (fields.webUrl || '').trim();
    if (!appFile && !webUrl) {
      return sendError(res, 400, 'Please upload an app file or provide a Web App Launch URL');
    }

    const id = 'app-' + crypto.randomBytes(5).toString('hex');
    let storedFileName = null;
    let fileName = null;
    let fileSize = 0;
    let sha256 = null;

    if (appFile) {
      const cleanName = sanitizeFilename(appFile.filename);
      storedFileName = `${id}-${cleanName}`;
      fs.writeFileSync(path.join(APP_FILES_DIR, storedFileName), appFile.data);
      fileName = appFile.filename;
      fileSize = appFile.data.length;
      sha256 = crypto.createHash('sha256').update(appFile.data).digest('hex');
    }

    let iconPath = null;
    if (files.iconFile) {
      const cleanIcon = sanitizeFilename(files.iconFile.filename);
      iconPath = `${id}-${cleanIcon}`;
      fs.writeFileSync(path.join(ICON_FILES_DIR, iconPath), files.iconFile.data);
    }

    const apps = readApps();
    const isFeatured = fields.featured === 'true' || fields.featured === '1';
    if (isFeatured) {
      for (const existing of apps) existing.featured = false;
    }

    const now = new Date().toISOString();
    const newApp = {
      id,
      name: name.slice(0, 80),
      tagline: (fields.tagline || '').trim().slice(0, 140),
      description: (fields.description || '').trim().slice(0, 4000),
      developer: (fields.developer || 'JPS Studio').trim().slice(0, 60),
      category: (fields.category || 'Utilities').trim(),
      platform: (fields.platform || 'Cross-Platform').trim(),
      version: (fields.version || '1.0.0').trim().slice(0, 30),
      changelog: (fields.changelog || 'Initial release').trim().slice(0, 1500),
      status: fields.status === 'draft' ? 'draft' : 'published',
      featured: isFeatured,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(fields.accentColor || '') ? fields.accentColor : '#6366f1',
      iconPath,
      fileName,
      storedFileName,
      fileSize,
      sha256,
      webUrl,
      downloads: 0,
      reviews: [],
      createdAt: now,
      updatedAt: now,
    };

    apps.unshift(newApp);
    writeApps(apps);
    return sendJson(res, 201, { app: computeAppStats(newApp) });
  }

  // Single app endpoints: /api/apps/:id and subpaths
  const appMatch = /^\/api\/apps\/([^/]+)(?:\/(rate))?$/.exec(pathname);
  if (appMatch) {
    const appId = decodeURIComponent(appMatch[1]);
    const subAction = appMatch[2];
    const apps = readApps();
    const index = apps.findIndex((a) => a.id === appId);
    if (index === -1) return sendError(res, 404, 'App not found');
    const app = apps[index];

    if (method === 'GET' && !subAction) {
      if (app.status !== 'published' && !isAuthenticated(req)) {
        return sendError(res, 404, 'App not found');
      }
      return sendJson(res, 200, { app: computeAppStats(app) });
    }

    if (method === 'POST' && subAction === 'rate') {
      if (app.status !== 'published') return sendError(res, 404, 'App not found');
      const body = await collectBody(req, 1024 * 32);
      let parsed = {};
      try {
        parsed = JSON.parse(body.toString('utf8') || '{}');
      } catch {
        return sendError(res, 400, 'Invalid JSON');
      }
      const rating = Math.min(5, Math.max(1, Math.round(Number(parsed.rating || 5))));
      const author = (parsed.author || 'Anonymous User').trim().slice(0, 40) || 'Anonymous User';
      const comment = (parsed.comment || '').trim().slice(0, 400);
      app.reviews = Array.isArray(app.reviews) ? app.reviews : [];
      app.reviews.unshift({
        author,
        rating,
        comment,
        createdAt: new Date().toISOString(),
      });
      writeApps(apps);
      return sendJson(res, 201, { app: computeAppStats(app) });
    }

    if (method === 'PATCH' && !subAction) {
      if (!isAuthenticated(req)) return sendError(res, 401, 'Unauthorized');
      const contentType = req.headers['content-type'] || '';
      let fields = {};
      let files = {};

      if (contentType.includes('multipart/form-data')) {
        const body = await collectBody(req, MAX_UPLOAD_BYTES);
        ({ fields, files } = parseMultipart(body, contentType));
      } else {
        const body = await collectBody(req, 1024 * 128);
        try {
          fields = JSON.parse(body.toString('utf8') || '{}');
        } catch {
          return sendError(res, 400, 'Invalid JSON');
        }
      }

      const editable = ['name', 'tagline', 'description', 'developer', 'category', 'platform', 'version', 'changelog', 'webUrl', 'accentColor'];
      for (const key of editable) {
        if (fields[key] !== undefined) {
          app[key] = String(fields[key]).trim();
        }
      }
      if (fields.status === 'published' || fields.status === 'draft') {
        app.status = fields.status;
      }
      if (fields.featured !== undefined) {
        const makeFeatured = fields.featured === true || fields.featured === 'true' || fields.featured === '1';
        if (makeFeatured) {
          for (const other of apps) other.featured = false;
        }
        app.featured = makeFeatured;
      }

      if (files.appFile) {
        removeFileIfExists(APP_FILES_DIR, app.storedFileName);
        const cleanName = sanitizeFilename(files.appFile.filename);
        app.storedFileName = `${app.id}-${Date.now()}-${cleanName}`;
        fs.writeFileSync(path.join(APP_FILES_DIR, app.storedFileName), files.appFile.data);
        app.fileName = files.appFile.filename;
        app.fileSize = files.appFile.data.length;
        app.sha256 = crypto.createHash('sha256').update(files.appFile.data).digest('hex');
      }

      if (files.iconFile) {
        removeFileIfExists(ICON_FILES_DIR, app.iconPath);
        const cleanIcon = sanitizeFilename(files.iconFile.filename);
        app.iconPath = `${app.id}-${Date.now()}-${cleanIcon}`;
        fs.writeFileSync(path.join(ICON_FILES_DIR, app.iconPath), files.iconFile.data);
      }

      app.updatedAt = new Date().toISOString();
      writeApps(apps);
      return sendJson(res, 200, { app: computeAppStats(app) });
    }

    if (method === 'DELETE' && !subAction) {
      if (!isAuthenticated(req)) return sendError(res, 401, 'Unauthorized');
      removeFileIfExists(APP_FILES_DIR, app.storedFileName);
      removeFileIfExists(ICON_FILES_DIR, app.iconPath);
      apps.splice(index, 1);
      writeApps(apps);
      return sendJson(res, 200, { deleted: true, id: appId });
    }
  }

  // Direct file download + atomic counter
  const dlMatch = /^\/api\/download\/([^/]+)$/.exec(pathname);
  if (method === 'GET' && dlMatch) {
    const appId = decodeURIComponent(dlMatch[1]);
    const apps = readApps();
    const app = apps.find((a) => a.id === appId);
    if (!app || (app.status !== 'published' && !isAuthenticated(req))) {
      return sendError(res, 404, 'App not found');
    }
    if (!app.storedFileName) {
      return sendError(res, 404, 'No downloadable package attached to this app');
    }
    const filePath = safeResolve(APP_FILES_DIR, app.storedFileName);
    if (!filePath || !fs.existsSync(filePath)) {
      return sendError(res, 404, 'Uploaded file missing on disk');
    }

    app.downloads = Number(app.downloads || 0) + 1;
    writeApps(apps);

    const stat = fs.statSync(filePath);
    const ext = path.extname(app.fileName || app.storedFileName).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const downloadName = sanitizeFilename(app.fileName || app.storedFileName);

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Content-Disposition': `attachment; filename="${downloadName}"`,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  return sendError(res, 404, 'API endpoint not found');
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }

    // Launchable single-file HTML web apps
    const liveMatch = /^\/apps-live\/([^/]+)$/.exec(pathname);
    if (req.method === 'GET' && liveMatch) {
      const appId = decodeURIComponent(liveMatch[1]);
      const apps = readApps();
      const app = apps.find((a) => a.id === appId);
      if (!app || (app.status !== 'published' && !isAuthenticated(req))) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('App not found');
      }
      if (!app.storedFileName || !/\.html?$/i.test(app.storedFileName)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('This app does not have an in-browser HTML bundle');
      }
      const filePath = safeResolve(APP_FILES_DIR, app.storedFileName);
      if (!serveStaticFile(res, filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bundle not found');
      }
      return;
    }

    // Serve uploaded icons safely
    if (req.method === 'GET' && pathname.startsWith('/uploads/icons/')) {
      const iconName = decodeURIComponent(pathname.slice('/uploads/icons/'.length));
      const iconPath = safeResolve(ICON_FILES_DIR, iconName);
      if (serveStaticFile(res, iconPath)) return;
      res.writeHead(404);
      return res.end('Icon not found');
    }

    // Serve static frontend files
    let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (relPath === 'admin') relPath = 'admin.html';
    const staticPath = safeResolve(PUBLIC_DIR, relPath);
    if (serveStaticFile(res, staticPath)) return;

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  } catch (err) {
    const status = err.statusCode || 500;
    if (!res.headersSent) {
      sendError(res, status, err.message || 'Internal server error');
    } else {
      res.end();
    }
  }
});

ensureDirectories();
loadConfig();
seedInitialApps();

server.listen(PORT, HOST, () => {
  console.log(`\n  JPS Studio Mini App Store running at:`);
  console.log(`  - Public Store:       http://localhost:${PORT}/`);
  console.log(`  - Developer Portal:   http://localhost:${PORT}/admin.html`);
  console.log(`  - Default Admin PIN:  admin123 (change anytime in Developer Portal)\n`);
});
