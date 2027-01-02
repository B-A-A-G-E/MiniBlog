import { articleCode } from "@Blog/shared/errors/code.js";

import { ConflictError, NotFoundError } from "@/common/error.js";

export class ArticleNotExistsError extends NotFoundError {
    constructor(message = "文章不存在") {
        super(articleCode.ARTICLE_NOT_EXISTS, message);
        this.name = "ArticleNotExistsError";
    }
}

export class ArticleVerNotExistsError extends NotFoundError {
    constructor(message = "版本不存在") {
        super(articleCode.ARTICLE_VER_NOT_EXISTS, message);
        this.name = "ArticleVerNotExistsError";
    }
}

export class ArticleSlugRegdError extends ConflictError {
    constructor(message = "slug 已被注册") {
        super(articleCode.ARTICLE_SLUG_REGD, message);
        this.name = "ArticleSlugRegdError";
    }
}
