import { z } from "zod";

import { userIdSchema } from "../users/schema.js";

import { MAX_VERIFY_CODE_LEN, MIN_PWD_LEN, MAX_PWD_LEN, SEND_CODE_PURPOSES } from "./constant.js";
import { nicknameSchema } from "../users/schema.js";

const verifyCodeSchema = z.string().length(MAX_VERIFY_CODE_LEN);

export const pwdSchema = z.string().min(MIN_PWD_LEN).max(MAX_PWD_LEN);

export const sendCodePurposeSchema = z.enum(SEND_CODE_PURPOSES);
export type SendCodePurpose = z.infer<typeof sendCodePurposeSchema>;

export const refreshTokenBodySchema = z.object({
    refreshToken: z.string()
});
export type RefreshTokenBody = z.infer<typeof refreshTokenBodySchema>;

// captcha

export const captchaRespSchema = z.object({
    id: z.string(),
    image: z.string().optional()
});
export type CaptchaResp = z.infer<typeof captchaRespSchema>;

// send-code

export const sendCodeBodySchema = z.object({
    email: z.email(),
    capId: z.string(),
    capInput: z.string(),
    purpose: sendCodePurposeSchema
});
export type SendCodeBody = z.infer<typeof sendCodeBodySchema>;

// register

export const regBodySchema = z.object({
    email: z.email(),
    nickname: nicknameSchema,
    pwd: pwdSchema,
    verifyCode: verifyCodeSchema
});
export type RegBody = z.infer<typeof regBodySchema>;

export const regRespSchema = z.object({
    id: userIdSchema,
    nickname: nicknameSchema,
    accessToken: z.string(),
    refreshToken: z.string()
});
export type RegResp = z.infer<typeof regRespSchema>;

//login

const verifyByCodeBodySchema = z.object({
    email: z.email(),
    verifyCode: verifyCodeSchema
});
export type VerifyByCodeBody = z.infer<typeof verifyByCodeBodySchema>;

const verifyByPwdBodySchema = z.object({
    email: z.email(),
    pwd: pwdSchema
});
export type VerifyByPwdBody = z.infer<typeof verifyByPwdBodySchema>;

export const loginBodySchema = z.discriminatedUnion("method", [
    verifyByCodeBodySchema.extend({ method: z.literal("code") }),
    verifyByPwdBodySchema.extend({ method: z.literal("pwd") })
]);
export type LoginBody = z.infer<typeof loginBodySchema>;

export const loginRespSchema = regRespSchema;
export type LoginResp = z.infer<typeof loginRespSchema>;

// retrieve-pwd

export const retrievePwdBodySchema = z.object({
    email: z.email(),
    verifyCode: verifyCodeSchema,
    newPwd: pwdSchema
});
export type RetrievePwdBody = z.infer<typeof retrievePwdBodySchema>;

// logout

export const logoutBodySchema = refreshTokenBodySchema;
export type LogoutBody = z.infer<typeof logoutBodySchema>;

//unregister

export const unregBodySchema = z.discriminatedUnion("method", [
    z.object({ method: z.literal("code"), verifyCode: verifyCodeSchema }),
    z.object({ method: z.literal("pwd"), pwd: pwdSchema }),
]);
export type UnregBody = z.infer<typeof unregBodySchema>;

// refresh

export const refreshBodySchema = refreshTokenBodySchema;
export type RefreshBody = z.infer<typeof refreshBodySchema>;

export const refreshRespSchema = z.object({
    accessToken: z.string(),
    refreshToken: z.string()
});
export type RefreshResp = z.infer<typeof refreshRespSchema>;
