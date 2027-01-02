
# MiniBlog

轻量级博客系统，采用 monorepo 结构：Vue 3 前端、Fastify 后端、SQLite 存储，共享 Zod schema 与类型。

## 技术栈

| 层 | 技术 |
|----|------|
| 前端 | TypeScript + Vue 3 + Vite |
| 后端 | TypeScript + Node.js + Fastify |
| 数据库 | SQLite（better-sqlite3 + Drizzle ORM，WAL 模式） |
| 校验 | Zod（前后端共享 schema） |
| 反向代理 | Nginx（生产环境） |

已取消 Redis：缓存/限流/会话全部由进程内方案或 SQLite 承担；定时任务用 `@node-cron/fastify` 内嵌在 Fastify 进程中。

## 项目结构

```text
MiniBlog/
├── .gitattributes
├── .gitignore
├── client/                         # Vue 3 前端（目前为测试页）
│   ├── env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── public/
│   │   ├── default-avatar.png
│   │   └── favicon.ico
│   ├── src/
│   │   ├── App.vue
│   │   └── main.ts
│   ├── tsconfig.app.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
├── deploy/                         # Nginx 与部署相关
│   ├── conf/
│   ├── docs/
│   ├── html/
│   └── nginx.exe
├── package.json                    # monorepo 根
├── package-lock.json
├── packages/
│   └── shared/                     # @Blog/shared，前后端共享
│       ├── package.json
│       └── src/
│           ├── constant.ts
│           ├── schema.ts
│           ├── articles/
│           ├── auth/
│           ├── comments/
│           ├── errors/
│           ├── files/
│           └── users/
└── server/
    ├── .env.example
    ├── docs/
    ├── drizzle.config.ts
    ├── package.json
    ├── public/                     # 开发期静态资源与测试前端
    ├── storage/                    # 运行时文件存储（不进 Git）
    ├── src/
    │   ├── app.ts
    │   ├── index.ts
    │   ├── test-server.ts
    │   ├── common/
    │   │   ├── constant.ts
    │   │   ├── error.ts
    │   │   └── utils/             # crypto / env / timestamp / token
    │   ├── db/
    │   │   ├── index.ts
    │   │   ├── query.ts
    │   │   ├── schema.ts
    │   │   └── test-helper.ts
    │   ├── modules/
    │   │   ├── articles/
    │   │   ├── auth/
    │   │   ├── comments/
    │   │   ├── files/
    │   │   └── users/
    │   ├── plugins/               # auth / error-handler / scheduler
    │   └── tasks/                 # cleanup.ts
    ├── tsconfig.json
    └── vitest.config.ts
```

## 快速开始

### 环境要求

- Node.js ≥ 20
- npm ≥ 10

### 安装依赖

```bash
npm i
```

### 配置环境变量

复制 `server/.env.example` 为 `server/.env`，按需填写：

```bash
cp server/.env.example server/.env
```

关键变量：

| 变量 | 说明 |
|------|------|
| `NODE_ENV` | `dev` 或 `production` |
| `HOST` / `PORT` | 监听地址与端口 |
| `DB_PATH` | SQLite 文件路径 |
| `JWT_SECRET` / `JWT_ISS` / `JWT_AUD` / `JWT_AT_EXP` / `JWT_RT_EXP` / `JWT_RT_EXP_SEC` | JWE 加密与 token 有效期 |
| `CAPTCHA_SECRET` | 图形验证码密钥 |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_LICENSE` | 邮件服务配置 |
| `VERIFY_CODE_EXP` / `VERIFY_CODE_ATTEMPTS` | 邮箱验证码有效期与尝试次数 |
| `STORAGE_ROOT` | 文件存储根目录 |
| `MAX_FILE_SIZE` / `MAX_FILE_SIMO` | 上传大小与并发限制 |

### 初始化数据库

```bash
cd server
npx drizzle-kit generate   # 生成迁移（首次）
npx drizzle-kit migrate    # 应用迁移
```

### 启动开发环境

```bash
# 后端（默认 8080 端口）
cd server
npm run dev
npm run dev:test # 使用内存数据库

# 前端（默认 5173 端口，代理 /api 到 8080）
cd client
npm run dev
```

后端启动后可直接访问测试页面：

- `http://localhost:8080/`
- `http://localhost:8080/test-front/auth.html`
- `http://localhost:8080/test-front/users.html`
- `http://localhost:8080/test-front/articles.html`
- `http://localhost:8080/test-front/files.html`
- `http://localhost:8080/test-front/comments.html`

### 运行测试

```bash
cd server
npm run test
```

测试使用内存 SQLite，自动应用迁移，无需手动初始化。

## 核心设计

### 分层与模块

- **路由层**（`modules/*/route.ts` 或 `routes/*.ts`）：只做参数校验、调用 service、返回响应，不含业务逻辑。路由只调 `service/index.ts` 暴露的函数，禁止绕过门面导入内部文件；`schema`/`shared`/`db` 可跨模块共享。
- **业务层**（`modules/*/service/`）：业务入口，通过 `service/index.ts` 对外暴露，外部模块禁止直接导入内部文件。
- **数据层**（`db/`）：Drizzle ORM 实例与表定义，全局共享。

模块依赖顺序：

``` mermaid
graph LR
    auth[auth] --> users[users]
    users --> files[files]
    files --> articles[articles]
    articles --> comments[comments]
```

### 错误处理

所有业务错误继承 `AppError`（携带 `code`、`statusCode`、`message`、`details?`），路由层只 `throw`，由 `plugins/error-handler.ts` 统一映射为 `{ error, message, details? }`。`error-handler` 禁止再抛异常。Zod 请求校验错误统一映射为 `400 VALIDATION_ERROR`。

### 认证

- 使用 JWE（`dir` + `A256GCM`）对称加密，access token 短期、refresh token 长期。
- refresh token 落 SQLite（`refresh_tokens` 表），支持轮转与吊销。
- `plugins/auth.ts` 提供 `authenticate`、`requireAdmin`、`optionalAuth` 三个装饰器。
- 用户注销为软删除（`users.deleted_at`），邮箱/昵称唯一索引仅对未删除用户生效。

### 文章版本

- 文章实体（`articles`）与版本（`article_vers`）分离：标题、摘要、正文属于版本；slug、状态、计数属于实体。
- 草稿 → 提交审核（MVP 直接发布）→ 发布，版本状态机：`draft / submitted / rejected / published`。
- `articles.current_ver` 指向最新发布版；正文以 Markdown 文件存磁盘（`storage/articles/<aid>/v<ver>.md`）。
- 文章事件（`article_events`）记录 `created / updated / submitted / rejected / published / trashed / restored / archived / hidden / shown`。
- 评价（`user_article_assmts`）：点赞/踩 + 收藏，计数在 `articles` 上累加。

### 评论

- 树形结构 + 懒加载：顶层 `by=aid`（`parent_id IS NULL`），子层 `by=pcid`，每节点返回 `child_count`。
- 软删：隐藏评论返回壳，非（评论作者 || 文章作者）时 `content = ""`、`hiddenBy = null`；隐藏不级联，`childCount` 不调整。
- 评论可见性跟随所属文章：`artCmtVisible(uid)` 要求文章公开可见（`status in (normal, archived)` 且 `currentVer > 0`），或访问者为文章作者（仅要求未过期）。
- `hidden_by` 非 `NULL` 表示被谁隐藏；评论作者与文章作者均可隐藏，隐藏者不同则返回 `409 COMMENT_HIDDEN_BY_OTHER`。
- 评论正文存 DB `comments.content`（上限 1e3）；评价表 `user_comment_assmts`。
- 分页 `nextCursor` 取 `rt[rt.length - 1]`（`limit + 1` 那条），语义为"下一页起点"，配合 `lte(id, cursor)` 闭区间。

### 文件

- 图片按用途分目录（`avatars`、`covers`、`articles`、`comments`），`files.purpose` 记录上传意图。
- 原图与预览图通过 `prvwId` 关联，`isPrvw` 标记类型；sharp 生成预览图。
- `GET /api/files/:fid` 内联预览（`optionalAuth` + `verifyFileAccessible`），`GET /api/files/:fid/download` 下载（`authenticate`）。
- 生产环境通过 `X-Accel-Redirect` 交由 Nginx 内部转发（`/protected-files/`）。
- 文章正文引用图片校验：解析 Markdown 中 `/api/files/:fid`，调 `verifyFileUsable`，拒绝外部 URL。
- 删除文件为软删（设置 `expires_at`），由定时任务清理磁盘与 DB。

### 定时清理

`tasks/cleanup.ts` 每日执行，清理过期草稿、回收站文章（含磁盘正文与关联文件）、临时文件、验证码、refresh token，并清理 `storage/tmp` 陈旧文件。

### 接口

完整接口清单见 `docs/api.md`，前缀 `/api`：

- `/api/auth`：captcha、send-code、register、login（pwd/code）、logout、reset-pwd、unregister、refresh
- `/api/users`：公开资料、搜索、本人资料、更新资料
- `/api/articles`：公开读（slug/versions/content/按作者/搜索/本人评价）、管理读（aid/versions/content/按状态/事件/评价）、写（创建/提交/草稿/更新/可见性/回收站/恢复）、评价
- `/api/files`：批量查、内联、下载、上传、删除
- `/api/comments`：按文章/父评论获取、本人评论、本人评价、评论评价、发布、可见性、评价

## 部署

生产环境用 Nginx 托管前端静态文件并反代 `/api`：

1. 前端构建：`cd client && npm run build`，产物在 `client/dist/`。
2. 后端构建：`cd server && npm run build`，用 `pm2` 或 `systemd` 启动 `dist/index.js`。
3. Nginx 配置参考 `deploy/conf/nginx.conf`：`/api` 转发到后端，其余路径指向 `client/dist/`；`/protected-files/` 配 `internal` 指令配合 `X-Accel-Redirect`；`client_max_body_size` ≥ `MAX_FILE_SIZE`；启用 gzip 与静态资源缓存；配置 HTTPS 证书。
4. 备份 `server/data/` 与 `server/storage/`，二者是运行时数据，不进 git。

## License

[MIT](LICENSE)

## 已知问题 / 待办

详见各目录 `docs/issue.md`

- 健壮性有待提高
- 未使用 FTS5，搜索性能不高
- 无缓存层，大量写入会降低性能
- 仅支持按时间倒序查询
- `setArticleTrashed` 恢复时只改回 `normal`；物理删除后收藏表关联问题待修
