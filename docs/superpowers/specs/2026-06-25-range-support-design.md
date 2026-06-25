# HTTP Range 请求支持 — 设计文档

日期：2026-06-25

## 背景与问题

`server.js` 的文件响应分支永远返回完整文件并发送 `200 OK`，忽略浏览器的 `Range` 请求头。视频在前端播放时，拖动进度条会触发 `Range: bytes=<start>-` 请求要求服务器只返回某一段并回 `206 Partial Content`；由于服务器不支持，浏览器无法 seek，进度条拖不动，只能从头顺序播放。

## 目标

让服务器正确处理 HTTP Range 请求，使视频可以拖动进度条，同时大文件下载支持断点续传。

## 改动范围

仅修改 `server.js` 中文件下载分支（当前约 109–124 行）。目录列表、路径安全检查、错误处理等其它逻辑不变。

## 行为规格

所有文件响应都附带 `Accept-Ranges: bytes` 头。

根据请求的 `Range` 头分三种情况：

1. **无 Range 头** — 保持现状：`200 OK`，`Content-Length: <total>`，流式返回完整文件。
2. **合法单段 Range**（如 `bytes=1000-`、`bytes=0-499`、`bytes=-500`）— 返回 `206 Partial Content`：
   - `Content-Range: bytes <start>-<end>/<total>`
   - `Content-Length: <end - start + 1>`
   - `Accept-Ranges: bytes`
   - 用 `fs.createReadStream(targetPath, { start, end })` 只读该段。
3. **非法 / 越界 Range**（起点 ≥ 文件大小，或格式无法解析为有效区间）— 返回 `416 Range Not Satisfiable`：
   - `Content-Range: bytes */<total>`
   - 空响应体。

### Range 解析细节

- 只支持单段 range。多段（`bytes=0-100,200-300`）不支持 —— 浏览器视频 seek 永远只发单段，YAGNI。检测到多段（含逗号）时按"无 Range"处理，回退到 `200` 完整响应。
- 支持后缀写法 `bytes=-N`（最后 N 字节）。
- `bytes=start-` 省略 end 时，end 取 `total - 1`。
- end 超过 `total - 1` 时，钳制到 `total - 1`。
- 非 `bytes=` 单位、或解析失败 → 按"无 Range"处理，回退到 `200`。
- 空文件（`total === 0`）且带 Range → 返回 `416`。

## 测试

手动验证：
- 把视频放进 `shared/`，浏览器打开，确认进度条可拖动。
- `curl -i -H "Range: bytes=0-99" http://localhost:8080/<video>` 应返回 `206`、`Content-Range`、`Content-Length: 100`。
- `curl -i -H "Range: bytes=99999999999-" ...` 应返回 `416`。
- 无 Range 的普通下载仍返回 `200` 且文件完整。
