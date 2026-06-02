# HTTP Server Helper — Design Spec

**Date:** 2026-06-02
**Status:** Draft
**Summary:** A zero-dependency Node.js tool that starts an HTTP server to browse and download files from a configured local directory over the LAN.

---

## 1. Motivation

Need a quick, zero-hassle way to share files from a local directory across a LAN — no cloud upload, no USB stick. This tool starts a read-only HTTP server that any device on the same network can browse via browser.

## 2. Scope

- **In scope:** Read-only HTTP GET requests, directory listing (HTML), file download, path traversal protection, auto port selection, LAN IP detection, JSON config.
- **Out of scope:** Upload, rename, delete, authentication, HTTPS, range requests, caching headers, subdirectory config, multiple share roots.

## 3. Architecture

```
Http_Server_Helper/
├── config.json
├── package.json
├── server.js            ← Entry point
└── lib/
    ├── config.js        ← Read & validate config.json
    ├── security.js      ← Path traversal guard
    ├── mime.js          ← MIME type lookup
    └── render.js        ← HTML directory listing
```

Each module is a single-file, single-responsibility unit under `lib/`. `server.js` wires them together — no logic beyond composition and the HTTP request handler.

## 4. Module Design

### 4.1 `lib/config.js`
- Reads `config.json` (in project root, resolved relative to `server.js`).
- Validates that `sharePath` exists, resolves to absolute path.
- Exits with a clear message if config is missing, unparseable, or `sharePath` is absent.
- Exports `{ sharePath }`.

### 4.2 `lib/security.js`
- `isPathSafe(requestedPath, shareRoot)` → `boolean`
- Resolves the requested path to its real (canonical) absolute path, then checks that it starts with `shareRoot`.
- Handles Windows path separators correctly.
- Returns `false` for non-existent paths (403, same as permission denied — no information leak).

### 4.3 `lib/mime.js`
- `getMime(filePath)` → `string`
- Maps common extensions (html, css, js, json, png, jpg, jpeg, gif, svg, ico, pdf, zip, txt, md, mp4, webm, mp3, wav, woff2, ttf) to MIME types.
- Falls back to `application/octet-stream` for unknown extensions.

### 4.4 `lib/render.js`
- `renderDirectory(dirPath, requestPath, entries)` → `string`
- `renderError(statusCode, message)` → `string`
- Produces minimal, clean HTML with inline CSS (no external deps).
- Directory listing shows: name (linked), size (human-readable), last modified time.
- Directories sorted first, then files; both alphabetically.
- Breadcrumb bar at top for navigation.

### 4.5 `server.js`
- Loads config, creates an HTTP server.
- Listens on port 0 (OS assigns a free port), prints the port and LAN IP(s).
- Request handler:
  1. Parse URL → decode → normalize.
  2. Only GET allowed → 405 otherwise.
  3. Resolve path → `isPathSafe` → 403 on failure.
  4. `stat` → 404 if missing.
  5. Directory → `renderDirectory` → 200.
  6. File → stream with correct MIME → 200.
  7. All errors caught → `renderError` with appropriate status.

## 5. Data Flow

```
Browser                    server.js                    lib modules
  │                           │                            │
  ├─ GET /docs/ ────────────►│                            │
  │                           ├─ resolve path ────────────► security
  │                           │◄── safe? ✓ ───────────────┤
  │                           ├─ stat path                 │
  │                           ├─ readdir ─────────────────► render
  │                           │◄── HTML string ───────────┤
  │◄── 200 HTML ──────────────┤                            │
  │                           │                            │
  ├─ GET /docs/readme.md ───►│                            │
  │                           ├─ resolve & check           │
  │                           ├─ getMime ─────────────────► mime
  │                           │◄── "text/markdown" ───────┤
  │                           ├─ fs.createReadStream       │
  │◄── 200 stream ───────────┤                            │
```

## 6. Error Handling

| Condition | HTTP Code | Response |
|-----------|-----------|----------|
| Method not GET | 405 | HTML error page |
| Path traversal attempt | 403 | HTML error page ("Access Denied") |
| Path not found | 404 | HTML error page ("Not Found") |
| Permission error (EACCES) | 403 | HTML error page |
| Unexpected server error | 500 | HTML error page + console.error |

All error pages share the same HTML template as directory listings for consistent UX.

## 7. Configuration Format

```json
{
  "sharePath": "/absolute/path/to/shared/directory"
}
```

Relative paths are resolved against the project root at startup. Invalid config causes immediate exit with a descriptive message.

## 8. Testing Strategy

- Manual: start server, browse from same machine and another LAN device.
- Edge cases to verify:
  - Path traversal (e.g. `GET /../../../etc/passwd`) → 403
  - Non-existent file → 404
  - Directory with no read permission → 403
  - Empty directory → clean empty listing
  - Config file missing → graceful exit
  - Config `sharePath` missing → graceful exit
