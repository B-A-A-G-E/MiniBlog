setArticleTrashed 在恢复文章时只会改为 normal
文章放入回收站时会被返回，但物理删除后无法获取，可能需要收藏表 ON DELETE SET NULL
