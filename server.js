const args = process.argv.slice(2);
if (args[0] === '--install' || args[0] === '--uninstall') {
  const autostart = require('./lib/autostart');
  if (args[0] === '--install') autostart.install();
  else autostart.uninstall();
  process.exit(0);
}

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

/**
 * Parse a single-segment HTTP Range header.
 * Returns:
 *   null            — no/unparseable range, caller should send full 200 response
 *   'invalid'       — syntactically valid but unsatisfiable, caller should send 416
 *   { start, end }  — satisfiable byte range (inclusive)
 */
function parseRange(header, total) {
  if (!header) return null;

  // Only "bytes=" unit supported; multi-segment (comma) falls back to full response
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;

  const [, startStr, endStr] = match;

  let start;
  let end;
  if (startStr === '') {
    // Suffix form "bytes=-N": last N bytes
    if (endStr === '') return null; // "bytes=-" is meaningless → full response
    const suffix = Number(endStr);
    if (suffix === 0) return 'invalid'; // last 0 bytes is unsatisfiable
    start = Math.max(total - suffix, 0);
    end = total - 1;
  } else {
    start = Number(startStr);
    end = endStr === '' ? total - 1 : Number(endStr);
  }

  // Empty file, or start past end of content → unsatisfiable
  if (total === 0 || start >= total || start > end) return 'invalid';

  // Clamp end to last byte
  if (end > total - 1) end = total - 1;

  return { start, end };
}

const server = http.createServer((req, res) => {
  // Handle client connection errors
  req.on('error', () => {});
  res.on('error', () => {});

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

  // Reject null bytes (crash guard for path.resolve)
  if (urlPath.includes('\x00')) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderError(400, 'Bad Request'));
  }

  // Normalize: strip trailing slash for root, ensure leading slash
  urlPath = urlPath.replace(/\/$/, '') || '/';

  // Resolve target path
  const relativePath = urlPath === '/' ? '.' : urlPath.slice(1);
  const targetPath = path.resolve(shareRoot, relativePath);

  // Basic boundary check: ensure resolved path stays inside share root
  const normalizedRoot = path.resolve(shareRoot) + path.sep;
  if (!targetPath.startsWith(normalizedRoot) && targetPath !== path.resolve(shareRoot)) {
    res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderError(403, 'Access Denied'));
  }

  // Stat the path (distinguishes 404 from 403)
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

  // Symlink escape check (requires file to exist)
  if (!isPathSafe(relativePath, shareRoot)) {
    res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderError(403, 'Access Denied'));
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
      // File download (with HTTP Range support for video seeking / resumable downloads)
      const mime = getMime(targetPath);
      const total = stat.size;
      const range = parseRange(req.headers.range, total);

      if (range === 'invalid') {
        res.writeHead(416, {
          'Content-Range': `bytes */${total}`,
          'Content-Type': 'text/html; charset=utf-8',
        });
        return res.end(renderError(416, 'Range Not Satisfiable'));
      }

      let streamOpts;
      if (range) {
        res.writeHead(206, {
          'Content-Type': mime,
          'Content-Length': range.end - range.start + 1,
          'Content-Range': `bytes ${range.start}-${range.end}/${total}`,
          'Accept-Ranges': 'bytes',
        });
        streamOpts = { start: range.start, end: range.end };
      } else {
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': total,
          'Accept-Ranges': 'bytes',
        });
        streamOpts = {};
      }

      const stream = fs.createReadStream(targetPath, streamOpts);
      stream.on('error', (err) => {
        console.error(err);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(renderError(500, 'Internal Server Error'));
        }
      });
      stream.pipe(res);
    }
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderError(500, 'Internal Server Error'));
    }
  }
});

const PORT = 8080;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is in use. Try another port or free it up.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  const port = server.address().port;
  console.log('='.repeat(50));
  console.log('  HTTP Server Helper — Ready');
  console.log('='.repeat(50));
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
  console.log('='.repeat(50));
  console.log('Press Ctrl+C to stop.');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down...');
  server.close(() => process.exit(0));
});
