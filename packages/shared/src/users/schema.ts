import { z } from "zod"

import { cursorQuerySchema, timestampSchema, userIdSchema, fileIdSchema } from "../schema.js";

import { MIN_NICKNAME_LEN, MAX_NICKNAME_LEN, MAX_SIGNATURE_LEN, USER_ROLES } from "./constant.js";

const sigSchema = z.string().max(MAX_SIGNATURE_LEN).nullable();

export { userIdSchema, type UserId } from "../schema.js";

export const nicknameSchema = z.string().min(MIN_NICKNAME_LEN).max(MAX_NICKNAME_LEN);

export const userRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof userRoleSchema>;

export const publicProfileRespSchema = z.object({
    id: userIdSchema,
    nickname: nicknameSchema,
    signature: sigSchema,
    avatarId: fileIdSchema.nullable(),
    createdAt: timestampSchema
});
export type PublicProfileResp = z.infer<typeof publicProfileRespSchema>;

export const userSearchQuerySchema = z.object({
    text: z.string(),
    ...cursorQuerySchema.shape
});
export type UserSearchQuery = z.infer<typeof userSearchQuerySchema>;

export const userLimitRespSchema = z.object({
    items: z.array(publicProfileRespSchema),
    nextCursor: userIdSchema.nullable()
});
export type UserLimitResp = z.infer<typeof userLimitRespSchema>;

export const selfProfileRespSchema = publicProfileRespSchema.extend({
    email: z.email(),
    role: userRoleSchema
});
export type SelfProfileResp = z.infer<typeof selfProfileRespSchema>;

export const profilePatchSchema = z.object({
    nickname: nicknameSchema.optional(),
    signature: sigSchema.nullable().optional(),
    avatarId: fileIdSchema.nullable().optional()
});
export type ProfilePatch = z.infer<typeof profilePatchSchema>;
