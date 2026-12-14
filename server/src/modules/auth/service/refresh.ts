import { eq } from "drizzle-orm";
import { randomUUIDv7 } from "node:crypto";

import { authCode } from "@Blog/shared/errors/code.js";
import type { RefreshBody, RefreshResp } from "@Blog/shared/auth/schema.js";

import { verifyToken, issueAccessToken, issueRefreshToken } from "@/common/utils/token.js";
import { UnauthorizedError } from "@/common/error.js";
import type { Conn } from "@/db/index.js";
import { refreshTokens } from "@/db/schema.js";

import { insertRefreshToken, deleteRTByJti } from "../repo.js";

export async function refresh(conn: Conn, body: RefreshBody): Promise<RefreshResp> {
    // 校验
    const rt = await verifyToken(body.refreshToken, "refresh");
    if (!rt.ok) throw new UnauthorizedError(authCode.REFRESH_INVALID); // 解密失败
    const jti = rt.payload.jti;
    if (!jti) throw new UnauthorizedError(authCode.REFRESH_INVALID); // 格式错误

    const user = conn
        .select({ uid: refreshTokens.userId, role: refreshTokens.userRole })
        .from(refreshTokens)
        .where(eq(refreshTokens.jti, jti)).get();
    if (!user) // 对应用户不存在
        throw new UnauthorizedError(authCode.REFRESH_INVALID);

    // 轮转
    const newJti = randomUUIDv7();
    const newAt = await issueAccessToken(user.uid, user.role);
    const newRt = await issueRefreshToken(user.uid, user.role, newJti);

    conn.transaction(tx => {
        insertRefreshToken(tx, newJti, user.uid);
        const deleted = deleteRTByJti(tx, jti);
        if (deleted.changes === 0) // token 过期/被吊销/不存在
            throw new UnauthorizedError(authCode.REFRESH_TOKEN_REVOKED);
    });
    
    return { accessToken: newAt, refreshToken: newRt };
}
