# HTTP Server Helper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-dependency Node.js HTTP server that shares a configured local directory over LAN with read-only browsing and download.

**Architecture:** Modular split — `config.js` handles config, `security.js` guards paths, `mime.js` maps types, `render.js` generates HTML, `server.js` wires them. All modules under `lib/`, no external dependencies.

**Tech Stack:** Node.js v24 (built-in `http`, `fs`, `path`, `net`, `os` modules only)

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`
- Create: `config.json`
- Create: `.gitignore`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "http-server-helper",
  "version": "1.0.0",
  "description": "Zero-dependency LAN file server — browse and download files from a local directory",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "license": "MIT"
}
```

- [ ] **Step 2: Create config.json**

```json
{
  "sharePath": "./shared"
}
```

- [ ] **Step 3: Create .gitignore**

```
node_modules/
```

- [ ] **Step 4: Commit**

```bash
git add package.json config.json .gitignore
git commit -m "chore: scaffold project with package.json and config"
```

---

### Task 2: Configuration reader

**Files:**
- Create: `lib/config.js`

- [ ] **Step 1: Write lib/config.js**

```javascript
const fs = require('fs');
const path = require('path');

function loadConfig(configPath) {
  if (!fs.existsSync(configPath)) {
    console.error(`Config file not found: ${configPath}`);
    process.exit(1);
  }

  let raw;
  try {
    raw = fs.readFileSync(configPath, 'utf-8');
  } catch (err) {
    console.error(`Cannot read config file: ${err.message}`);
    process.exit(1);
  }

  let config;
  try {
    config = JSON.parse(raw);
  } catch (err) {
    console.error(`Invalid JSON in config file: ${err.message}`);
    process.exit(1);
  }

  if (!config.sharePath || typeof config.sharePath !== 'string') {
    console.error('config.json must contain a "sharePath" string.');
    process.exit(1);
  }

  const sharePath = path.resolve(path.dirname(configPath), config.sharePath);

  if (!fs.existsSync(sharePath)) {
    console.error(`sharePath does not exist: ${sharePath}`);
    process.exit(1);
  }

  const stat = fs.statSync(sharePath);
  if (!stat.isDirectory()) {
    console.error(`sharePath is not a directory: ${sharePath}`);
    process.exit(1);
  }

  return { sharePath };
}

module.exports = { loadConfig };
```

- [ ] **Step 2: Verify with smoke test**

Run: `node -e "const {loadConfig} = require('./lib/config'); console.log(loadConfig('./config.json'))"`
Expected: prints `{ sharePath: '<absolute path to shared>' }`

- [ ] **Step 3: Create shared directory**

```bash
mkdir -p shared
echo "Hello from shared!" > shared/hello.txt
```

- [ ] **Step 4: Commit**

```bash
git add lib/config.js
git commit -m "feat: add config reader module"
```

---

### Task 3: Path security guard

**Files:**
- Create: `lib/security.js`

- [ ] **Step 1: Write lib/security.js**

```javascript
const fs = require('fs');
const path = require('path');

function isPathSafe(requestedPath, shareRoot) {
  // Resolve requested path against share root
  const targetPath = path.resolve(shareRoot, requestedPath);

  // Resolve to real path (canonical, following symlinks on supported platforms)
  let realPath;
  try {
    realPath = fs.realpathSync(targetPath);
  } catch {
    // File doesn't exist or can't be resolved — deny access
    return false;
  }

  // Normalize share root for comparison
  const normalizedRoot = path.resolve(shareRoot) + path.sep;

  // Must start with share root (handles `..` traversal and symlink escape)
  return realPath.startsWith(normalizedRoot) || realPath === path.resolve(shareRoot);
}

module.exports = { isPathSafe };
```

- [ ] **Step 2: Verify with quick tests**

Run:
```
node -e "
const {isPathSafe} = require('./lib/security');
const share = process.cwd() + '/shared';
console.log('safe hello.txt:', isPathSafe('hello.txt', share));         // true
console.log('unsafe ../etc:', isPathSafe('../etc/passwd', share));      // false
console.log('unsafe /etc:', isPathSafe('/etc/passwd', share));          // false
console.log('missing file:', isPathSafe('nonexistent.txt', share));     // false
"
```

Expected:
```
safe hello.txt: true
unsafe ../etc: false
unsafe /etc: false
missing file: false
```

- [ ] **Step 3: Commit**

```bash
git add lib/security.js
git commit -m "feat: add path security guard module"
```

---

### Task 4: MIME type lookup

**Files:**
- Create: `lib/mime.js`

- [ ] **Step 1: Write lib/mime.js**

```javascript
const path = require('path');

const MIME_TYPES = {
  '.html': 'text/html',
  '.htm':  'text/html',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.mjs':  'application/javascript',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.webp': 'image/webp',
  '.pdf':  'application/pdf',
  '.zip':  'application/zip',
  '.tar':  'application/x-tar',
  '.gz':   'application/gzip',
  '.txt':  'text/plain',
  '.md':   'text/markdown',
  '.csv':  'text/csv',
  '.xml':  'application/xml',
  '.mp4':  'video/mp4',
  '.webm': 'video/webm',
  '.mp3':  'audio/mpeg',
  '.wav':  'audio/wav',
  '.ogg':  'audio/ogg',
  '.woff':  'font/woff',
  '.woff2': 'font/woff2',
  '.ttf':   'font/ttf',
  '.otf':   'font/otf',
};

function getMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

module.exports = { getMime };
```

- [ ] **Step 2: Verify**

Run:
```
node -e "
const {getMime} = require('./lib/mime');
console.log('txt:', getMime('readme.txt'));
console.log('png:', getMime('image.png'));
console.log('unknown:', getMime('file.xyz'));
"
```

Expected:
```
txt: text/plain
png: image/png
unknown: application/octet-stream
```

- [ ] **Step 3: Commit**

```bash
git add lib/mime.js
git commit -m "feat: add MIME type lookup module"
```

---

### Task 5: HTML directory listing renderer

**Files:**
- Create: `lib/render.js`

- [ ] **Step 1: Write lib/render.js**

```javascript
const fs = require('fs');
const path = require('path');

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
}

function formatDate(date) {
  return date.toISOString().replace('T', ' ').substring(0, 19);
}

function breadcrumbHtml(requestPath) {
  if (requestPath === '/') return '';

  const parts = requestPath.replace(/^\/|\/$/g, '').split('/');
  let html = '<nav style="margin-bottom:16px;">';
  html += '<a href="/">📁 root</a> / ';

  let cumulativePath = '';
  for (let i = 0; i < parts.length; i++) {
    cumulativePath += '/' + parts[i];
    if (i === parts.length - 1) {
      html += `<strong>${escapeHtml(parts[i])}</strong>`;
    } else {
      html += `<a href="${escapeHtml(cumulativePath + '/')}">${escapeHtml(parts[i])}</a> / `;
    }
  }

  html += '</nav>';
  return html;
}

function renderDirectory(requestPath, entries) {
  // Sort: directories first, then files, alphabetically
  entries.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  let rows = '';
  for (const entry of entries) {
    const href = encodeURIComponent(entry.name) + (entry.isDir ? '/' : '');
    const icon = entry.isDir ? '📁' : '📄';
    const link = `<a href="${escapeHtml(href)}">${icon} ${escapeHtml(entry.name)}</a>`;
    const size = entry.isDir ? '-' : formatSize(entry.size);
    const mtime = formatDate(entry.mtime);
    rows += `<tr><td>${link}</td><td style="text-align:right;">${size}</td><td>${mtime}</td></tr>\n`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Index of ${escapeHtml(requestPath)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
         max-width: 960px; margin: 40px auto; padding: 0 20px; background: #fafafa; color: #333; }
  h1 { font-size: 1.4em; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 6px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  th, td { padding: 10px 16px; text-align: left; border-bottom: 1px solid #eee; }
  th { font-weight: 600; font-size: 0.85em; color: #888; text-transform: uppercase; }
  tr:hover { background: #f5f5f5; }
  a { color: #1a73e8; text-decoration: none; }
  a:hover { text-decoration: underline; }
  nav a { color: #1a73e8; }
</style>
</head>
<body>
<h1>Index of ${escapeHtml(requestPath)}</h1>
${breadcrumbHtml(requestPath)}
<table>
<tr><th>Name</th><th style="text-align:right;">Size</th><th>Modified</th></tr>
${rows}
</table>
</body>
</html>`;
}

function renderError(statusCode, message) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${statusCode} — ${escapeHtml(message)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
         max-width: 600px; margin: 100px auto; padding: 0 20px; text-align: center;
         background: #fafafa; color: #333; }
  h1 { font-size: 3em; margin: 0; color: #d93025; }
  p { font-size: 1.1em; color: #666; margin-top: 8px; }
  a { color: #1a73e8; }
</style>
</head>
<body>
<h1>${statusCode}</h1>
<p>${escapeHtml(message)}</p>
<p><a href="/">← Back to root</a></p>
</body>
</html>`;
}

module.exports = { renderDirectory, renderError };
```

- [ ] **Step 2: Verify renderError**

Run:
```
node -e "
const {renderError} = require('./lib/render');
console.log(renderError(404, 'Not Found'));
"
```
Expected: valid HTML containing `404` and `Not Found`

- [ ] **Step 3: Commit**

```bash
git add lib/render.js
git commit -m "feat: add HTML directory listing renderer"
```

---

### Task 6: HTTP server entry point

**Files:**
- Create: `server.js`

- [ ] **Step 1: Write server.js**

```javascript
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { loadConfig } = require('./lib/config');
const { isPathSafe } = require('./lib/security');
const { getMime } = require('./lib/mime');
const { renderDirectory, renderError } = require('./lib/render');

const config = loadConfig(path.join(__dirname, 'config.json'));
const shareRoot = config.sharePath;

const server = http.createServer((req, res) => {
  // Only GET
  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderError(405, 'Method Not Allowed'));
  }

  // Parse path
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderError(400, 'Bad Request'));
  }

  // Normalize: strip trailing slash for root, ensure leading slash
  urlPath = urlPath.replace(/\/$/, '') || '/';

  // Security check
  const relativePath = urlPath === '/' ? '.' : urlPath.slice(1);
  if (!isPathSafe(relativePath, shareRoot)) {
    res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderError(403, 'Access Denied'));
  }

  const targetPath = path.resolve(shareRoot, relativePath);

  // Stat the path
  let stat;
  try {
    stat = fs.statSync(targetPath);
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderError(404, 'Not Found'));
    }
    if (err.code === 'EACCES' || err.code === 'EPERM') {
      res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderError(403, 'Access Denied'));
    }
    console.error(err);
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderError(500, 'Internal Server Error'));
  }

  try {
    if (stat.isDirectory()) {
      // Directory listing
      const entries = fs.readdirSync(targetPath, { withFileTypes: true });
      const dirEntries = entries.map(dirent => {
        let size = 0;
        let mtime = new Date(0);
        try {
          const s = fs.statSync(path.join(targetPath, dirent.name));
          size = s.size;
          mtime = s.mtime;
        } catch {}
        return {
          name: dirent.name,
          isDir: dirent.isDirectory(),
          size,
          mtime,
        };
      });

      const html = renderDirectory(urlPath.endsWith('/') ? urlPath : urlPath + '/', dirEntries);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } else {
      // File download
      const mime = getMime(targetPath);
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': stat.size,
      });
      const stream = fs.createReadStream(targetPath);
      stream.pipe(res);
      stream.on('error', (err) => {
        console.error(err);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(renderError(500, 'Internal Server Error'));
        }
      });
    }
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderError(500, 'Internal Server Error'));
    }
  }
});

// Auto-select port
server.listen(0, () => {
  const port = server.address().port;
  console.log('═'.repeat(50));
  console.log('  HTTP Server Helper — Ready');
  console.log('═'.repeat(50));
  console.log('');

  // Print LAN IPs
  const interfaces = os.networkInterfaces();
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        console.log(`  http://${addr.address}:${port}`);
      }
    }
  }
  console.log(`  http://localhost:${port}`);
  console.log('');
  console.log(`  Serving: ${shareRoot}`);
  console.log('═'.repeat(50));
  console.log('Press Ctrl+C to stop.');
});
```

- [ ] **Step 2: Verify it starts**

Run:
```
node server.js
```

Expected: prints server banner with LAN IP and port, serving the shared directory. Then Ctrl+C to stop.

- [ ] **Step 3: Commit**

```bash
git add server.js
git commit -m "feat: add HTTP server entry point"
```

---

### Task 7: Integration verification

**Files:**
- Create: `shared/hello.txt` (already done in Task 2)
- Create: `shared/subdir/note.txt`

- [ ] **Step 1: Add test fixtures**

```bash
mkdir -p shared/subdir
echo "Hello from shared!" > shared/hello.txt
echo "This is in a subdirectory." > shared/subdir/note.txt
echo "console.log('hi');" > shared/script.js
```

- [ ] **Step 2: Start server and test via curl**

Start server in background, then run:

```
# Test directory listing
Invoke-WebRequest -Uri "http://localhost:<port>/" -UseBasicParsing | Select-Object StatusCode

# Test file download
Invoke-WebRequest -Uri "http://localhost:<port>/hello.txt" -UseBasicParsing | Select-Object StatusCode,Content

# Test subdirectory
Invoke-WebRequest -Uri "http://localhost:<port>/subdir/" -UseBasicParsing | Select-Object StatusCode

# Test 404
Invoke-WebRequest -Uri "http://localhost:<port>/nonexistent" -UseBasicParsing | Select-Object StatusCode

# Test path traversal blocked
Invoke-WebRequest -Uri "http://localhost:<port>/../config.json" -UseBasicParsing | Select-Object StatusCode
```

Expected: 200, 200, 200, 404, 403

- [ ] **Step 3: Commit test fixtures**

```bash
git add shared/
git commit -m "test: add shared directory test fixtures"
```

---
