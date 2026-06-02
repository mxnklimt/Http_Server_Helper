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
