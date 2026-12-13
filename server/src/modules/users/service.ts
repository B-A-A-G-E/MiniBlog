import { eq, lte, like, isNull, and, desc } from "drizzle-orm";
import { SqliteError } from "better-sqlite3";

import type {
    UserId,
    PublicProfileResp,
    UserSearchQuery, UserLimitResp,
    SelfProfileResp,
    ProfilePatch
} from "@blog/shared/users/schema.js";

import type { Conn } from "@/db/index.js";
import { files, users } from "@/db/schema.js";

import { verifyFileUsable } from "#/files/service/verify.js";

import { NicknameRegdError } from "#/auth/error.js";
import { UserNotExistsError } from "./error.js";

const userSelectPubFileds = {
    id: users.id, nickname: users.nickname, signature: users.signature,
    avatarId: users.avatarId, createdAt: users.createdAt,
};

export function getPublicProfile(conn: Conn, id: UserId): PublicProfileResp {
    const user = conn.select(userSelectPubFileds)
        .from(users)
        .where(and(
            eq(users.id, id),
            isNull(users.deletedAt)
        ))
    .get();
    
    if (!user) throw new UserNotExistsError();
    return user;
}

export function getSelfProfile(conn: Conn, id: UserId): SelfProfileResp {
    const user = conn.select({
        ...userSelectPubFileds,
        email: users.email,
        role: users.role
    })
    .from(users)
    .where(and(
            eq(users.id, id),
            isNull(users.deletedAt)
        ))
    .get();
    
    if (!user) throw new UserNotExistsError();
    return user;
}

export function searchUser(conn: Conn, query: UserSearchQuery): UserLimitResp {
    const pattern = `%${query.text}%`

    const rt = conn.select(userSelectPubFileds)
        .from(users)
        .where(and(
            isNull(users.deletedAt),
            like(users.nickname, pattern),
            query.cursor ? lte(users.id, query.cursor) : undefined
        ))
        .orderBy(desc(users.id))
        .limit(query.limit + 1) // 用于判断是否有下一页
    .all();
    
    const hasNext = rt.length > query.limit;
    const items = hasNext ? rt.slice(0, query.limit) : rt;
    const nextCursor = hasNext && items.length > 0
        ? rt[rt.length - 1]!.id
        : null;
    
    return { results: items, nextCursor };
}

export function updateProfile(conn: Conn, id: UserId, body: ProfilePatch) {
    conn.transaction(tx => {
        try {
            // 去除空字段
            const patchData = Object.fromEntries(
                Object.entries(body).filter(([, v]) => v !== undefined)
            );
            if (Object.keys(patchData).length === 0) return;

            if (body.avatarId)
                verifyFileUsable(conn, body.avatarId, "avatar")
            
            const oldAvatar = tx
                .select({ id: users.avatarId })
                .from(users)
                .where(and(
                    eq(users.id, id),
                    isNull(users.deletedAt)
                ))
            .get();
            if (!oldAvatar) throw new UserNotExistsError();

            if (oldAvatar.id) {
                tx.delete(files)
                    .where(eq(files.id, oldAvatar.id))
                .run();
            }

            tx.update(users)
                .set(patchData)
                .where(and(
                    eq(users.id, id),
                    isNull(users.deletedAt)
                ))
            .run();
        } catch (err) {
            if (err instanceof SqliteError) {
                if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
                    if (err.message.includes("users.nickname")) throw new NicknameRegdError();
                }
            }
            throw err;
        }
    });
}
