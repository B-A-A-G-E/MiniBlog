import { z } from "zod";

import { commentIdSchema } from "../schema.js";

import { COMMENT_STATUSES } from "./constant.js";

export { commentIdSchema, type CommentId } from "../schema.js";

export const commentSatusSchema = z.enum(COMMENT_STATUSES);
export type CommentStatus = z.infer<typeof commentSatusSchema>;
