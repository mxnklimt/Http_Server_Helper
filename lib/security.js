const fs = require('fs');
const path = require('path');

function isPathSafe(requestedPath, shareRoot) {
  // Resolve share root to canonical path (following symlinks)
  let realRoot;
  try {
    realRoot = fs.realpathSync(path.resolve(shareRoot));
  } catch {
    // Share root itself doesn't exist or can't be resolved — deny everything
    return false;
  }

  // Resolve requested path against canonical share root
  const targetPath = path.resolve(realRoot, requestedPath);

  // Resolve to real path (canonical, following symlinks)
  let realPath;
  try {
    realPath = fs.realpathSync(targetPath);
  } catch {
    // File doesn't exist or can't be resolved — deny access
    return false;
  }

  const normalizedRoot = realRoot + path.sep;

  // Must start with share root (handles `..` traversal and symlink escape)
  return realPath.startsWith(normalizedRoot) || realPath === realRoot;
}

module.exports = { isPathSafe };
