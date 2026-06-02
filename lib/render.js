function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
      html += `<a href="${escapeHtml(encodeURI(cumulativePath + '/'))}">${escapeHtml(parts[i])}</a> / `;
    }
  }

  html += '</nav>';
  return html;
}

function renderDirectory(requestPath, entries) {
  // Sort: directories first, then files, alphabetically (copy to avoid mutation)
  const sorted = [...entries].sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  let rows = '';
  if (sorted.length === 0) {
    rows = '<tr><td colspan="3" style="text-align:center;color:#888;">(empty)</td></tr>\n';
  } else {
    for (const entry of sorted) {
      const href = encodeURIComponent(entry.name) + (entry.isDir ? '/' : '');
      const icon = entry.isDir ? '📁' : '📄';
      const link = `<a href="${escapeHtml(href)}">${icon} ${escapeHtml(entry.name)}</a>`;
      const size = entry.isDir ? '-' : formatSize(entry.size);
      const mtime = formatDate(entry.mtime);
      rows += `<tr><td>${link}</td><td style="text-align:right;">${size}</td><td>${mtime}</td></tr>\n`;
    }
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
