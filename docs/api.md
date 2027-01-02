# 接口

prefix: `/api`

### auth

prefix: `/auth`

``` bash
GET /captcha # 生成图形验证码
POST /send-code # 发送邮箱验证码
POST /register # 注册
POST /login # 登录
POST /logout # 登出
POST /reset-pwd # 找回密码
POST /unregister # 注销
POST /refresh # 刷新 token
```

### users

prefix: `/users`

``` bash
GET /:uid # 获取公开资料（id、nickname、signature、avatarId、createdAt）
GET /search?text=&cursor=&limit= # 搜索用户
GET /me # 获取本人完整资料

PATCH /me # 更新资料
```

### articles

prefix: `/articles`

``` bash
GET /:slug?ver= # 依据 slug 和版本（不填: 最新版）获取已发布文章元数据
GET /:slug/versions?cursor=&limit= # 获取已发布文章所有已发布版本元数据
GET /:slug/content?ver= # 获取已发布文章正文（该请求必须指定 ver）

GET /?uid=&cursor=&limit= # 依据作者 id 获取文章元数据列表
GET /search?text=&match=&tags=&tags=&cursor=&limit= # 按匹配对象（match）和标签（可选，全部匹配）搜索文章（all（默认）, slug, title, summary）
GET /assmts/me?cursor=&limit= # 获取本人对文章的评价

GET /manage/:aid?ver= # 依据 aid 和版本（不填: 最新版）获取文章元数据
GET /manage/:aid/versions?cursor=&limit= # 获取文章所有版本元数据
GET /manage/:aid/content?ver= # 获取文章正文（该请求必须指定 ver）
GET /manage?estatus=&vstatus=&cursor=&limit= # 依据文章实体状态（estatus）或版本状态（vstatus）获取文章元数据列表
GET /manage/:aid/events?scope=&ver=&type=&cursor=&limit= # 按范围、类型和版本获取文章事件
"""
scope, ver 互斥
所有事件：scope=all
实体事件：scope=entity
所有版本事件：scope=vers
第一版事件：ver=1
"""
GET /manage/:aid/assmts?cursor=&limit= # 获取文章评价

POST /manage # 创建新文章实体
POST /manage/:aid/submit # 提交审核（直接发布）
POST /manage/:aid/draft #  新建草稿
PATCH /manage/:aid # 更新草稿
PATCH /manage/:aid/vis # 更新文章可见性
DELETE /manage/:aid?force= # 文章实体放回收站或直接删除（force=true）
POST /manage/:aid/restore # 恢复文章
PUT /:slug/assmts # 更新文章评价
```

### files

prefix: `/files`

``` bash
GET /?by=&id= # 获取 by（aid, cid） 所对资源下的所有图片原图及预览图 id
GET /?by=&ids=&ids= # 获取预览图（by=prvwId）所对的所有图片原图及预览图 id
GET /:fid # 获取图片
GET /:fid/download # 下载文件

POST /single # 上传单个文件，前期不支持多文件上传，使用此接口过渡
DELETE /:fid # 删除文件
```

### comments

prefix: `/comments`

``` bash
GET /?by=&id=&cursor=&limit= # 依据 id 获取评论（by: aid, pcid）
GET /me?cursor=&limit= # 获取本人评论
GET /assmts/me?cursor=&limit= # 获取本人对评论的评价
GET /:cid/assmts?cursor=&limit= # 获取评论评价

POST / # 在 文章/父评论下发布评论
PATCH /:cid/vis # 更新评论可见性
PUT /:cid/assmts # 更新评论评价
```

注：`cursor` 在依时间降序排列的结果列表（如版本、评论）中从 latest=0 的 id 开始递减
