# 个人工作台 v0.1

已实现：单用户初始化与登录、首页统计、任务增改/完成/软删除、项目关联、Markdown 笔记与本机草稿、月/周/日日历、个人日程、统一搜索、文件上传/下载、数据 JSON 导出。默认无演示数据。

## 本机运行（无需 Docker）

需要 Node.js 22 及以上与 pnpm。

```powershell
pnpm install
pnpm dev
```

打开 http://127.0.0.1:5173 ，首次访问自行设置至少 12 位密码。API 为 http://127.0.0.1:3000 。本地开发使用 PGlite，数据库保存在 `data/db`，附件保存在 `data/files`，退出重启后仍保留。断开互联网后基础业务仍可操作，服务进程需继续运行。

正式构建与单进程运行：

```powershell
pnpm build
pnpm start
```

然后访问 http://127.0.0.1:3000 。`pnpm typecheck` 与 `pnpm test` 验证类型和核心 API。

浏览器流程验收：构建后运行 `pnpm exec tsx scripts/smoke.ts`，默认使用本机 Microsoft Edge 无头模式。使用临时数据库，测试后关闭；截图保存在 `test-results`。

源码整包：PowerShell 运行 `./scripts/package.ps1`，生成 `artifacts/个人工作台-v0.1.zip` 与 SHA256 清单，包含项目文档和源码，排除依赖、构建产物、运行数据库、真实 `.env`、测试产物和归档目录。

## Docker + PostgreSQL

安装 Docker 后，复制 `.env.example` 为 `.env`，加入 `POSTGRES_PASSWORD=自行设置的高强度密码`。

```powershell
docker compose up -d --build
```

访问 http://localhost:3000 。数据库未暴露公网端口。云端部署时需要额外配置域名、HTTPS 反向代理及 `COOKIE_SECURE=true`；本仓库 Compose 默认仅供本机访问。当前机器尚未安装 Docker，因此 Compose 交付配置尚未在本机实际执行。

## 配置和数据

环境变量：`DATABASE_URL`（设置后使用独立 PostgreSQL）、`DATA_DIR`、`PORT`、`HOST`、`MAX_UPLOAD_MB`（默认 20）、`COOKIE_SECURE`。这些变量需由启动环境提供；`pnpm dev/start` 不会自动读取 `.env`，可使用 Node 的 `--env-file` 或 PowerShell `$env:MAX_UPLOAD_MB='30'` 设置；Docker Compose 自动读取 `.env`。

记录导出在设置页。PGlite 完整备份需要先停止进程，再复制整个 `data` 目录；恢复到同版本 PGlite 时停机替换目录。JSON 导出仅用于数据携带，不等于数据库备份。独立 PostgreSQL 使用 `pg_dump` 加附件卷备份。PGlite 到独立 PostgreSQL 的数据导入工具、备份自动化与恢复界面尚未交付。

## 首版边界

钉钉、模型 API、Skill 执行、定时 Worker、SSE、OpenAPI 客户端生成和完整备份恢复计划在后续阶段；设置页明确显示待接入。当前使用共享 TypeBox 类型约束 API 数据结构。搜索在前端按已加载的记录执行；日历读取全部个人数据并显示设备时区（建议设备为 Asia/Shanghai）。记录已软删除但尚无回收站恢复界面；文件尚未关联到单条任务/笔记，尚无删除功能；密码修改和重置界面待补充。

附件作为下载提供，不在浏览器内执行。笔记草稿保存在当前浏览器 localStorage，不能作为跨设备备份；退出后同一浏览器仍保留草稿。首版面向本机使用，公网部署前应完成生产认证、备份和恢复验收。
