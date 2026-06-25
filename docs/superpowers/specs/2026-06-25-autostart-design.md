# Auto-Start on Login — Design Spec

**Date:** 2026-06-25
**Status:** Approved
**Summary:** Add `--install` / `--uninstall` CLI flags to `server.js` that register or remove a Windows Task Scheduler entry, causing the HTTP server to launch automatically when the current user logs in.

---

## 1. Motivation

Users want the file server to be available immediately after logging into Windows without needing to manually run `node server.js` each time.

## 2. Scope

- **In scope:** Windows user-level auto-start via Task Scheduler; `--install` and `--uninstall` CLI flags; visible console window on launch.
- **Out of scope:** macOS/Linux support, silent/background mode, service-level (SYSTEM) startup, GUI tray icon.

## 3. Architecture

```
server.js  ──→  parse process.argv
                ├── --install   → require('./lib/autostart').install()  → process.exit(0)
                ├── --uninstall → require('./lib/autostart').uninstall() → process.exit(0)
                └── (no args)  → normal HTTP server startup (unchanged)

lib/autostart.js  ← new module
```

No changes to `config.json`, `lib/config.js`, `lib/security.js`, `lib/mime.js`, or `lib/render.js`. Existing HTTP server behavior is unaffected.

## 4. Module Design

### 4.1 `lib/autostart.js`

Exports two functions: `install()` and `uninstall()`.

**`install()`**
1. Resolve `nodePath = process.execPath` — absolute path to the running Node.js binary.
2. Resolve `serverPath = path.join(__dirname, '..', 'server.js')` — absolute path to the entry point.
3. Build the `/tr` value: `"<nodePath>" "<serverPath>"` (quoted to handle spaces in paths).
4. Call `spawnSync('schtasks', ['/create', '/tn', 'HttpServerHelper', '/tr', tr, '/sc', 'onlogon', '/f'])`.
   - `/sc onlogon` — triggers on current-user login (user-level task, no admin rights needed).
   - `/f` — overwrites silently if the task already exists (idempotent).
5. On non-zero exit: print error from stderr/stdout and `process.exit(1)`.
6. On success: print confirmation and `node server.js --uninstall` reminder.

**`uninstall()`**
1. Call `spawnSync('schtasks', ['/delete', '/tn', 'HttpServerHelper', '/f'])`.
2. On non-zero exit: print friendly "auto-start was not registered" message (not an error exit).
3. On success: print confirmation.

Uses `spawnSync` (not `execSync`) to avoid shell re-interpretation of quoted paths containing spaces.

### 4.2 `server.js` changes

Add at the top, before any server setup:

```js
const args = process.argv.slice(2);
if (args[0] === '--install' || args[0] === '--uninstall') {
  const autostart = require('./lib/autostart');
  if (args[0] === '--install') autostart.install();
  else autostart.uninstall();
  process.exit(0);
}
```

## 5. User Experience

```
$ node server.js --install
  Auto-start registered. Server will launch on next login.
  Task name: HttpServerHelper
  To remove: node server.js --uninstall

$ node server.js --uninstall
  Auto-start removed.

$ node server.js --uninstall  (when not registered)
  Auto-start was not registered (nothing to remove).
```

## 6. Error Handling

| Condition | Behavior |
|-----------|----------|
| `schtasks` fails on install | Print stderr/stdout, `process.exit(1)` |
| Task already exists on install | Overwritten silently (`/f` flag) |
| Task not found on uninstall | Print friendly message, exit 0 |
| `schtasks` fails on uninstall for other reason | Print error message, exit 0 |

## 7. Platform Notes

- Windows only. `schtasks` is built into all modern Windows versions (XP+).
- The task runs as the current user; no administrator privileges required.
- Task is visible in Windows Task Scheduler GUI under the name `HttpServerHelper`.
- `server.js` uses `__dirname` to locate `config.json`, so the working directory at launch time does not matter.

## 8. Testing

- Run `node server.js --install`; open Task Scheduler GUI and verify `HttpServerHelper` task exists with correct action and logon trigger.
- Log off and log back in; verify server console window appears automatically.
- Run `node server.js --uninstall`; verify task is removed from Task Scheduler.
- Run `node server.js --uninstall` again; verify friendly "not registered" message.
- Run `node server.js` (no args); verify normal server startup is unaffected.
