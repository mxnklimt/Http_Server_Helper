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
    console.error(result.error ? result.error.message : (result.stderr || result.stdout));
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
    const msg = (result.stderr || result.stdout || '').toLowerCase();
    if (msg.includes('cannot find') || msg.includes('does not exist')) {
      console.log('Auto-start was not registered (nothing to remove).');
    } else {
      console.error('Failed to remove auto-start:');
      console.error(result.stderr || result.stdout);
    }
    return;
  }

  console.log('Auto-start removed.');
}

module.exports = { install, uninstall };
