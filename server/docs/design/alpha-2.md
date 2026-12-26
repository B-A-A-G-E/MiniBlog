# alpha-2 设计文档

## 规划

### articles

- [x] 补全限流
- [x] 收紧字数限制至 **1e5**
- [x] 补全正文链接检查
- [x] 加入文章标签
- [x] 文章元数据加入标签：`tags: z.array(articleTagSchema)`
- [x] 加入依标签搜索功能
- [x] 补全文章事件获取功能
- [x] 加入文章评价

### nginx

- [ ] 静态资源托管（Vue 的 dist/）
- [ ] /api 反向代理到 Fastify
- [ ] /protected-files/ 的 internal 指令（配合 X-Accel-Redirect）
- [ ] client_max_body_size 要 ≥ MAX_FILE_SIZE（你的默认 10MB）
- [ ] HTTPS 证书
- [ ] gzip 和静态资源缓存

## api

### articles

prefix: `/articles`

#### Update

``` bash
x GET /search?text=&match=&cursor=&limit=
[x] GET /search?text=&match=&tags=&tags=&cursor=&limit= # 按标签搜索文章（可选，全部匹配）
```

#### Add

``` bash
[x] GET /manage/:aid/events?scope=&ver=&type=&cursor=&limit= # 按范围、类型和版本获取文章事件
"""
scope, ver 互斥
所有事件：scope=all
实体事件：scope=entity
所有版本事件：scope=vers
第一版事件：ver=1
"""
[x] GET /assmts?uid=&cursor=&limit= # 依据 uid 获取文章评价
[x] GET /manage/:aid/assmts?cursor=&limit= # 获取文章评价

[x] PUT /:slug/assmts # 更新文章评价
```
