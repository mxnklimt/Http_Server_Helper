# Auto-Start on Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `--install` / `--uninstall` CLI flags to `server.js` that register or remove a Windows Task Scheduler logon-trigger entry so the HTTP server starts automatically when the current user logs in.

**Architecture:** A new `lib/autostart.js` module wraps `spawnSync('schtasks', ...)` calls for install and uninstall. `server.js` checks `process.argv` at the very top (before any server setup) and delegates to `autostart` then exits; the normal server startup path is unchanged.

**Tech Stack:** Node.js built-ins only — `child_process.spawnSync`, `path`. Windows `schtasks.exe` (built into all Windows versions, no admin required for user-level tasks).

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `lib/autostart.js` | **Create** | `install()` and `uninstall()` using schtasks |
| `server.js` | **Modify** (top of file) | Detect `--install`/`--uninstall` args, delegate, exit |
| `README.md` | **Modify** | Document the auto-start commands |

---

## Task 1: Create `lib/autostart.js`

**Files:**
- Create: `lib/autostart.js`

- [ ] **Step 1: Create the file with `install()` and `uninstall()`**

Create `lib/autostart.js` with this exact content:

```js
const { spawnSync } = require('child_process');
const path = require('path');

const TASK_NAME = 'HttpServerHelper';

function install() {
  const nodePath = process.execPath;
  const serverPath = path.join(__dirname, '..', 'server.js');
  const tr = `"${nodePath}" "${serverPath}"`;

  const result = spawnSync('schtasks', [
    '/create',
    '/tn', TASK_NAME,
    '/tr', tr,
    '/sc', 'onlogon',
    '/f',
  ], { encoding: 'utf8' });

  if (result.status !== 0) {
    console.error('Failed to register auto-start:');
    console.error(result.stderr || result.stdout);
    process.exit(1);
  }

  console.log('Auto-start registered. Server will launch on next login.');
  console.log(`Task name: ${TASK_NAME}`);
  console.log('To remove: node server.js --uninstall');
}

function uninstall() {
  const result = spawnSync('schtasks', [
    '/delete',
    '/tn', TASK_NAME,
    '/f',
  ], { encoding: 'utf8' });

  if (result.status !== 0) {
    console.log('Auto-start was not registered (nothing to remove).');
    return;
  }

  console.log('Auto-start removed.');
}

module.exports = { install, uninstall };
```

- [ ] **Step 2: Verify the module loads and exports correctly**

Run in the project root:

```
node -e "const a = require('./lib/autostart'); console.log(typeof a.install, typeof a.uninstall);"
```

Expected output:
```
function function
```

- [ ] **Step 3: Commit**

```
git add lib/autostart.js
git commit -m "feat: add lib/autostart.js for Windows Task Scheduler integration"
```

---

## Task 2: Wire `--install` / `--uninstall` into `server.js`

**Files:**
- Modify: `server.js` (insert 6 lines at the very top, before `const http = require('http')`)

- [ ] **Step 1: Add arg detection at the top of `server.js`**

Insert these lines as the very first code in `server.js`, before the existing `const http = require('http');` line:

```js
const args = process.argv.slice(2);
if (args[0] === '--install' || args[0] === '--uninstall') {
  const autostart = require('./lib/autostart');
  if (args[0] === '--install') autostart.install();
  else autostart.uninstall();
  process.exit(0);
}
```

The top of `server.js` should now look like:

```js
const args = process.argv.slice(2);
if (args[0] === '--install' || args[0] === '--uninstall') {
  const autostart = require('./lib/autostart');
  if (args[0] === '--install') autostart.install();
  else autostart.uninstall();
  process.exit(0);
}

const http = require('http');
const fs = require('fs');
// ... rest unchanged
```

- [ ] **Step 2: Test `--install` registers the task**

Run:
```
node server.js --install
```

Expected terminal output:
```
Auto-start registered. Server will launch on next login.
Task name: HttpServerHelper
To remove: node server.js --uninstall
```

Then verify the task exists in Task Scheduler:
```
schtasks /query /tn HttpServerHelper /fo list
```

Expected: output contains `Task Name: \HttpServerHelper`, `Status: Ready`, and the trigger shows `At log on`.

- [ ] **Step 3: Test `--install` is idempotent (run again)**

Run:
```
node server.js --install
```

Expected: same success output as Step 2, no error (the `/f` flag overwrites silently).

- [ ] **Step 4: Test `--uninstall` removes the task**

Run:
```
node server.js --uninstall
```

Expected output:
```
Auto-start removed.
```

Verify removal:
```
schtasks /query /tn HttpServerHelper
```

Expected: `ERROR: The system cannot find the file specified.`

- [ ] **Step 5: Test `--uninstall` when not registered**

Run again (task already removed):
```
node server.js --uninstall
```

Expected output:
```
Auto-start was not registered (nothing to remove).
```

Expected exit code: 0 (no error, process exits cleanly).

- [ ] **Step 6: Verify normal startup is unchanged**

Run:
```
node server.js
```

Expected: server starts normally, prints LAN addresses, listens on port 8080. The arg check must not interfere.

- [ ] **Step 7: Commit**

```
git add server.js
git commit -m "feat: add --install/--uninstall CLI flags for auto-start on login"
```

---

## Task 3: Update README.md

**Files:**
- Modify: `README.md` (add new section after "配置")

- [ ] **Step 1: Add auto-start section to README.md**

Insert the following new section after the `## 配置` section and before the `## 功能` section:

```markdown
## 开机自启动（Windows）

注册开机自启动（用户登录时自动启动服务器）：

```bash
node server.js --install
```

取消自启动：

```bash
node server.js --uninstall
```

- 自启动任务名为 `HttpServerHelper`，可在 Windows **任务计划程序** 中查看或手动删除
- 无需管理员权限
- 仅支持 Windows
```

- [ ] **Step 2: Verify README renders correctly**

Open `README.md` and confirm the new section appears between "配置" and "功能", that all code blocks are properly fenced, and that there are no broken markdown elements.

- [ ] **Step 3: Commit**

```
git add README.md
git commit -m "docs: add auto-start usage instructions to README"
```

---

## Final Verification

- [ ] Run `node server.js --install` → task appears in Task Scheduler
- [ ] Log off and log back in → server console window appears automatically on login
- [ ] Run `node server.js --uninstall` → task removed from Task Scheduler
- [ ] Run `node server.js` → normal server starts, port 8080, no regression
