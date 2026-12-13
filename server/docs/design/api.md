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
POST /retrieve-pwd # 找回密码
POST /unregister # 注销
POST /refresh # 刷新 token
```

### users

prefix: `/users`

``` bash
GET /:uid # 获取公开资料（id、nickname、signature、avatarId、createdAt）
GET /search?text=&cursor=&limit= # 搜索用户
#GET /:uid/assmts?cursor=&limit= # 获取评价（需本人或管理员）
#GET /:uid/comments?cursor=&limit= # 获取评论（需本人或管理员）
GET /me # 获取本人完整资料

PATCH /me # 更新资料
```

### articles

prefix: `/articles`

``` bash
GET /:slug?ver= # 依据 slug 和版本（不填: 最新版）获取已发布文章元数据
GET /:slug/versions # 获取已发布文章所有已发布版本元数据
GET /:slug/content?ver= # 获取已发布文章正文（该请求必须指定 ver）
#GET /:aid/events?type=&cursor=&limit= # 按类型（all: 所有）获取文章事件
#GET /:aid/assmts?cursor=&limit= # 获取文章评价
#GET /:aid/comments?cursor=&limit= # 获取文章评论
GET /?uid=&cursor=&limit= # 依据作者 id 获取文章元数据列表
GET /search?text=&match=&cursor=&limit= # 按匹配对象（match）搜索文章（all（默认）, slug, title, summary）

GET /manage/:aid?ver= # 依据 aid 和版本（不填: 最新版）获取文章元数据
GET /manage/:aid/versions # 获取文章所有版本元数据
GET /manage/:aid/content?ver= # 获取文章正文（该请求必须指定 ver）
GET /manage?estatus=&vstatus=&cursor=&limit= # 依据文章实体状态（estatus）或版本状态（vstatus）获取文章元数据列表

POST /manage # 创建新文章实体
POST /manage/:aid/submit # 提交审核（直接发布）
POST /manage/:aid/draft #  新建草稿
PATCH /manage/:aid # 更新草稿
PATCH /manage/:aid/vis # 更新文章可见性
DELETE /manage/:aid # 文章实体放回收站
POST /manage/:aid/restore # 恢复文章
#PATCH /:aid/assmts # 更新文章评价
```

### files

prefix: `/files`

``` bash
GET /?by=&id= # 获取 by（articleId, commentId） 所对资源下的所有图片原图及预览图 id
GET /?by=&ids=a&ids=b # 获取预览图（by=prvwId）所对的所有图片原图及预览图 id
GET /:fid # 获取图片
GET /:fid/download # 下载文件

#POST / # 上传多个文件
POST /single # 上传单个文件，前期不支持多文件上传，使用此接口过渡
DELETE /:fid # 删除文件
```
<!--
### comments

``` bash
GET /:pcid?cursor=&limit= # 获取父评论下的子评论

POST /:aid/comment # 在文章下发布评论
POST /:pcid/reply # 在父评论下发布评论
POST /:cid/vis # 更新评论可见性
DELETE /:cid # 删除评论
PATCH /:cid/assmts # 点赞评论
```
-->

注：`cursor` 在依时间降序排列的结果列表（如版本、评论）中从 latest=0 的 id 开始递减
