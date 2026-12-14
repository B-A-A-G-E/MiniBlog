
import { EncryptJWT, jwtDecrypt, type JWTPayload } from "jose";
import crypto from "node:crypto";

import type { UserId, UserRole } from "@Blog/shared/users/schema.js";

import { JWT_SECRET, JWT_ISS, JWT_AUD, JWT_AT_EXP, JWT_RT_EXP } from "../constant.js";

type TokenType = "access" | "refresh";
type IssueOptions =
	| { kind: "access" }
	| { kind: "refresh", jti: string };

const JWE_KEY = crypto.createHash("sha256").update(JWT_SECRET).digest();

export const tokenCode = {
	TOKEN_KIND_MISMATCH: "TOKEN_KIND_MISMATCH"
};

// 按类型签发 token
async function issueToken(uid: UserId, role: UserRole, tokenOption: IssueOptions) {
	const payload: JWTPayload = {
		kind: tokenOption.kind,
		role,
    	...(tokenOption.kind === "refresh" && { jti: tokenOption.jti }),
	};
	return await new EncryptJWT(payload)
		.setProtectedHeader({ alg: "dir", enc: "A256GCM" })
		.setSubject(uid)
		.setIssuer(JWT_ISS)
		.setAudience(JWT_AUD)
		.setIssuedAt()
		.setExpirationTime(tokenOption.kind === "access" ? JWT_AT_EXP : JWT_RT_EXP)
		.encrypt(JWE_KEY);
}

// 签发 access token
export async function issueAccessToken(uid: UserId, role: UserRole) {
	return await issueToken(uid, role, { kind: "access" });
}

export async function issueRefreshToken(uid: UserId, role: UserRole, jti: string) {
	return await issueToken(uid, role, { kind: "refresh", jti });
}

export async function verifyToken(token: string, tokenKind: TokenType = "access") {
	try {
		const { payload, protectedHeader } = await jwtDecrypt(token, JWE_KEY, {
			issuer: JWT_ISS,
			audience: JWT_AUD,
			clockTolerance: 10,
		});

		if (payload.kind !== tokenKind) {
			return { ok: false as const, tokenKind, error: tokenCode.TOKEN_KIND_MISMATCH };
		}

		return { ok: true as const, tokenKind, payload, protectedHeader };
	} catch (err: any) {
		return { ok: false as const, tokenKind, error: err.code || err.message };
	}
}
