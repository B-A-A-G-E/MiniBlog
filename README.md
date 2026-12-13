<!--ai generated-->
<!--手写真不累吗-->
# MiniBlog

一个轻量级博客系统，采用 monorepo 结构：Vue 3 前端、Fastify 后端、SQLite 存储，共享 Zod schema 与类型。

## 技术栈

| 层 | 技术 |
|----|------|
| 前端 | TypeScript + Vue 3 + Vite |
| 后端 | TypeScript + Node.js + Fastify |
| 数据库 | SQLite（better-sqlite3 + Drizzle ORM） |
| 校验 | Zod（前后端共享 schema） |
| 反向代理 | Nginx（生产环境） |

## 项目结构

```
MiniBlog/
├── .gitattributes
├── .gitignore
├── a.txt
├── client/
│   ├── .gitignore
│   ├── .vscode/
│   │   └── extensions.json
│   ├── env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── public/
│   │   ├── default-avatar.png
│   │   └── favicon.ico
│   ├── README.md
│   ├── src/
│   │   ├── App.vue
│   │   └── main.ts
│   ├── tsconfig.app.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
├── deploy/
│   ├── conf/
│   │   ├── fastcgi.conf
│   │   ├── fastcgi_params
│   │   ├── koi-utf
│   │   ├── koi-win
│   │   ├── mime.types
│   │   ├── nginx.conf
│   │   ├── scgi_params
│   │   ├── uwsgi_params
│   │   └── win-utf
│   ├── contrib/
│   │   ├── geo2nginx.pl
│   │   ├── README
│   │   ├── unicode2nginx/
│   │   │   ├── koi-utf
│   │   │   ├── unicode-to-nginx.pl
│   │   │   └── win-utf
│   │   └── vim/
│   │       ├── ftdetect/
│   │       │   └── nginx.vim
│   │       ├── ftplugin/
│   │       │   └── nginx.vim
│   │       ├── indent/
│   │       │   └── nginx.vim
│   │       └── syntax/
│   │           └── nginx.vim
│   ├── docs/
│   │   ├── CHANGES
│   │   ├── CHANGES.ru
│   │   ├── CODE_OF_CONDUCT.md
│   │   ├── CONTRIBUTING.md
│   │   ├── LICENSE
│   │   ├── OpenSSL.LICENSE
│   │   ├── PCRE.LICENCE
│   │   ├── README.md
│   │   ├── SECURITY.md
│   │   ├── SUPPORT.md
│   │   └── zlib.LICENSE
│   ├── html/
│   │   ├── 50x.html
│   │   └── index.html
│   └── nginx.exe
├── package.json
├── package-lock.json
├── packages/
│   └── shared/
│       ├── package.json
│       └── src/
│           ├── articles/
│           │   ├── constant.ts
│           │   └── schema.ts
│           ├── auth/
│           │   ├── constant.ts
│           │   └── schema.ts
│           ├── comments/
│           │   ├── constant.ts
│           │   └── schema.ts
│           ├── constant.ts
│           ├── errors/
│           │   ├── code.ts
│           │   └── schema.ts
│           ├── files/
│           │   ├── constant.ts
│           │   └── schema.ts
│           ├── schema.ts
│           └── users/
│               ├── constant.ts
│               └── schema.ts
└── server/
    ├── .env.example
    ├── .vscode/
    │   └── settings.json
    ├── docs/
    │   └── design/
    │       ├── api.md
    │       ├── bug.md
    │       ├── db_init.sql
    │       └── skills.md
    ├── drizzle.config.ts
    ├── migrations/
    │   ├── 0000_wooden_mesmero.sql
    │   └── meta/
    │       ├── _journal.json
    │       └── 0000_snapshot.json
    ├── package.json
    ├── package-lock.json
    ├── public/
    │   ├── default-avatar.png
    │   └── test-front/
    │       ├── articles.html
    │       ├── auth.html
    │       ├── files.html
    │       └── users.html
    ├── src/
    │   ├── app.ts
    │   ├── common/
    │   │   ├── constant.ts
    │   │   ├── error.ts
    │   │   └── utils/
    │   │       ├── crypto.ts
    │   │       ├── env.ts
    │   │       └── token.ts
    │   ├── db/
    │   │   ├── index.ts
    │   │   ├── schema.ts
    │   │   └── test-helpers.ts
    │   ├── index.ts
    │   ├── modules/
    │   │   ├── articles/
    │   │   │   ├── error.ts
    │   │   │   ├── repo.ts
    │   │   │   ├── route.ts
    │   │   │   └── service/
    │   │   │       ├── audit.ts
    │   │   │       ├── edit.ts
    │   │   │       ├── get-manage.ts
    │   │   │       ├── get-public.ts
    │   │   │       └── index.ts
    │   │   ├── auth/
    │   │   │   ├── error.ts
    │   │   │   ├── repo.ts
    │   │   │   ├── route.ts
    │   │   │   └── service/
    │   │   │       ├── captcha.ts
    │   │   │       ├── index.ts
    │   │   │       ├── login.ts
    │   │   │       ├── logout.ts
    │   │   │       ├── refresh.ts
    │   │   │       ├── register.ts
    │   │   │       ├── retrieve-pwd.ts
    │   │   │       ├── send-code.ts
    │   │   │       ├── unregister.ts
    │   │   │       └── verify.ts
    │   │   ├── files/
    │   │   │   ├── error.ts
    │   │   │   ├── route.ts
    │   │   │   └── service/
    │   │   │       ├── delete.ts
    │   │   │       ├── get.ts
    │   │   │       ├── index.ts
    │   │   │       ├── upload.ts
    │   │   │       └── verify.ts
    │   │   └── users/
    │   │       ├── error.ts
    │   │       ├── route.ts
    │   │       └── service.ts
    │   ├── plugins/
    │   │   ├── auth.ts
    │   │   ├── error-handler.ts
    │   │   └── scheduler.ts
    │   ├── tasks/
    │   │   └── cleanup.ts
    │   └── test-server.ts
    ├── tsconfig.json
    └── vitest.config.ts
```

## 快速开始

### 环境要求

- Node.js ≥ 20
- npm ≥ 10

### 安装依赖

```bash
npm install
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
| `JWT_SECRET` | JWE 加密密钥 |
| `CAPTCHA_SECRET` | 图形验证码密钥 |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_LICENSE` | 邮件服务配置 |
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
# 后端（默认 3000 端口）
cd server
npm run dev

# 前端（默认 5173 端口，代理 /api 到 3000）
cd client
npm run dev
```

后端启动后可直接访问测试页面：

- `http://127.0.0.1:3000/test-front/auth.html`
- `http://127.0.0.1:3000/test-front/users.html`
- `http://127.0.0.1:3000/test-front/articles.html`
- `http://127.0.0.1:3000/test-front/files.html`

### 运行测试

```bash
cd server
npm test
```

测试使用内存 SQLite，自动应用迁移，无需手动初始化。

## 核心设计

### 分层与模块

- **路由层**（`modules/*/route.ts`）：只做参数校验、调用 service、返回响应，不含业务逻辑。
- **业务层**（`modules/*/service/`）：业务入口，通过 `service/index.ts` 对外暴露，外部模块禁止直接导入内部文件。
- **数据层**（`db/`）：Drizzle ORM 实例与表定义，全局共享。

### 错误处理

所有业务错误继承 `AppError`，携带 `code`、`statusCode`、`message`。路由层只 `throw`，由 `plugins/error-handler.ts` 统一映射为 `{ error, message, details? }`。

### 认证

- 使用 JWE（`dir` + `A256GCM`）对称加密，access token 短期、refresh token 长期。
- refresh token 落 SQLite（`refresh_tokens` 表），支持撤销与轮转。
- `plugins/auth.ts` 提供 `authenticate`、`requireAdmin`、`optionalAuth` 三个装饰器。

### 文章版本

- 文章实体（`articles`）与版本（`article_vers`）分离。
- 标题、摘要、正文属于版本；slug、状态、计数属于实体。
- 草稿 → 提交审核（MVP 直接发布）→ 发布，版本状态机：`draft / submitted / rejected / published`。

### 文件

- 图片按用途分目录（`avatars`、`covers`、`articles`、`comments`）。
- 原图与预览图通过 `prvwId` 关联，`isPrvw` 标记类型。
- `GET /api/files/:fid` 内联预览，`GET /api/files/:fid/download` 下载。

### 定时清理

`tasks/cleanup.ts` 每日执行，清理过期草稿、回收站文章、临时文件、验证码、refresh token，并同步删除磁盘文件。

## 部署

生产环境用 Nginx 托管前端静态文件并反代 `/api`：

1. 前端构建：`cd client && npm run build`，产物在 `client/dist/`。
2. 后端构建：`cd server && npm run build`，用 `pm2` 或 `systemd` 启动 `dist/index.js`。
3. Nginx 配置参考 `deploy/conf/nginx.conf`，将 `/api` 转发到后端，其余路径指向 `client/dist/`。
4. 备份 `server/data/` 与 `server/storage/`，二者是运行时数据，不进 git。

## License

MIT

## 问题

- 仅完成了后端及共享层 mvp 与部分扩展内容
- 存在部分命名风格（如是否缩写）不一致
- 健壮性有待提高
- 未使用 fts5，搜索性能不高
- 无缓存层，大量写入会降低性能
