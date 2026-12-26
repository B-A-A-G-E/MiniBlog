import { articleCode } from "@Blog/shared/errors/code.js";

import { ConflictError, ForbiddenError, NotFoundError } from "@/common/error.js";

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

export class RequireAuthorError extends ForbiddenError {
    constructor(message = "仅作者可访问") {
        super(articleCode.REQUIRE_AUTHOR, message);
        this.name = "RequireAuthorError";
    }
}
