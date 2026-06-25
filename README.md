# Http Server Helper

零依赖的局域网文件服务器 — 一行命令启动，浏览器直接浏览和下载本地目录文件。

## 快速开始

```bash
# 1. 编辑 config.json 设置共享目录
# { "sharePath": "D:/your/folder" }

# 2. 启动
node server.js
```

终端会打印局域网访问地址，复制到浏览器即可浏览和下载文件。

## 目录结构

```
Http_Server_Helper/
├── server.js            # 入口
├── config.json          # 配置文件
├── package.json
└── lib/
    ├── config.js        # 配置读取与校验
    ├── security.js      # 路径穿越防护
    ├── mime.js          # MIME 类型映射
    └── render.js        # HTML 目录列表与错误页
```

## 配置

`config.json`：

```json
{
  "sharePath": "./shared"
}
```

`sharePath` 支持相对路径（相对于项目根目录）或绝对路径。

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

## 功能

- 📁 目录浏览（HTML 页面，面包屑导航）
- 📄 文件下载（40+ 种 MIME 类型支持）
- 🎬 HTTP Range 请求支持（视频可拖动进度条、大文件断点续传）
- 🔒 路径穿越防护（`..` 遍历 + 符号链接逃逸）
- 🔌 固定端口 8080
- 🌐 自动检测局域网 IP 并打印访问地址
- 零外部依赖，仅使用 Node.js 内置模块

## 安全

- 仅允许 GET 请求（只读模式）
- `..` 路径穿越和绝对路径注入均被拦截
- 符号链接解析后检查是否在共享目录内
- 所有输出内容经过 HTML 实体转义

## License

MIT
