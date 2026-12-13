import { eq } from "drizzle-orm";

import type { UserId } from "@blog/shared/users/schema.js";
import { verifyToken } from "@/common/utils/token.js";
import type { Conn } from "@/db/index.js";
import { refreshTokens } from "@/db/schema.js";

import type { LogoutBody } from "@blog/shared/auth/schema.js";
import { deleteRTByJti } from "../repo.js";

export async function logout(conn: Conn, uid: UserId, body: LogoutBody) {
    const rt = await verifyToken(body.refreshToken, "refresh")
    if (!rt.ok) return; // 静默处理

    const jti = rt.payload.jti;
    if (!jti) return;

    const owner = conn.select({ uid: refreshTokens.userId })
        .from(refreshTokens)
        .where(eq(refreshTokens.jti, jti))
    .get();
    
    if (owner && owner.uid === uid)
        deleteRTByJti(conn, jti);
}
