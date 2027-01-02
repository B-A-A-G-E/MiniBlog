import { commentCode } from "@Blog/shared/errors/code.js";

import { NotFoundError } from "@/common/error.js";

export class CommentNotExistsError extends NotFoundError {
    constructor(message = "评论不存在") {
        super(commentCode.COMMENT_NOT_EXISTS, message);
        this.name = "CommentNotExistsError";
    }
}
