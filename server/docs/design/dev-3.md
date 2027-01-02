# dev-3 设计文档 [x]

## 规划

### articles

- [x] 将评价获取限定为本人评价

### comments

- [x] 加入评论

### files

- [x] 补全 `files/` 下预览及下载接口权限的校验

## api

### articles

#### update

``` bash
x GET /assmts?uid=&cursor=&limit=
[x] GET /assmts/me?cursor=&limit= # 获取本人对文章的评价
```

### comments

prefix: `/comments`

#### add

``` bash
[x] GET /?by=&id=&cursor=&limit= # 依据 id 获取评论（by: aid, pcid）
[x] GET /me?cursor=&limit= # 获取本人评论
[x] GET /assmts/me?cursor=&limit= # 获取本人对评论的评价
[x] GET /:cid/assmts?cursor=&limit= # 获取评论评价

[x] POST / # 在 文章/父评论下发布评论
[x] PATCH /:cid/vis # 更新评论可见性
[x] PUT /:cid/assmts # 更新评论评价
```

- 评论作者可以隐藏自己的评论
- 文章作者可以隐藏自己文章下的评论
