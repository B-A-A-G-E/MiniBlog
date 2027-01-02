# dev-4 设计文档 [ ]

## 规划

### recommend

- [ ] 加入推荐

## api

### recommend

#### add

prefix: `/recommend`

``` bash
GET /articles?strategy=latest&cursor=&limit= # 按照文章更新时间逆序推荐公开文章
GET /articles?strategy=random # 随机推荐 MAX_LIMIT_SIZE 篇公开文章
```
