# 设计文档 3

## 规划

### articles

- [ ] 加入文章评价

### comments

- [ ] 加入评论

### files

- [ ] 补全 `files/` 下预览及下载接口权限的校验

## api

### comments

prefix: `/comments`

#### Add

``` bash
GET /?by=&id=&cursor=&limit= # 依据 id 获取评论（by: uid, aid, pcid）
GET /:cid/assmts?offset=&limit= # 获取评论评价
GET /assmts?uid=&offset=&limit= # 依据 uid 获取评论评价

POST /?aid= # 在文章下发布评论
POST /?pcid= # 在父评论下发布评论
PATCH /:cid/vis # 更新评论可见性
DELETE /:cid # 物理删除评论
PUT /:cid/assmts # 更新评论评价
```

- 评论作者可以删/隐藏自己的评论
- 文章作者可以隐藏自己文章下的评论