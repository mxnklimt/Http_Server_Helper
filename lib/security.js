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
