import { eq, and, or } from "drizzle-orm";

import type { UserId } from "@Blog/shared/users/schema.js";
import type { FileId } from "@Blog/shared/files/schema.js";

import type { Conn } from "@/db/index.js";
import { files } from "@/db/schema.js";
import { fileVisible } from "../repo.js";

import { ForbiddenError } from "@/common/error.js";
import { FileNotExistsError } from "../error.js";

import { getTimeInSec } from "@/common/utils/timestamp.js";

export function deleteFileById(conn: Conn, id: FileId, uploaderId: UserId) {
    conn.transaction(tx => {
        const f = tx
            .select({
                uploaderId: files.uploaderId,
                prvwId: files.prvwId,
                isPrvw: files.isPrvw
            })
            .from(files)
            .where(and(
                fileVisible(),
                eq(files.id, id)
            ))
        .get();
        
        if (!f) throw new FileNotExistsError();
        if (f.uploaderId !== uploaderId) throw new ForbiddenError();

        const now = getTimeInSec();

        if (f.isPrvw) {
            tx.update(files)
                .set({ expiresAt: now })
                .where(eq(files.prvwId, id))
            .run();
        } // 原图一并删除
        
        tx.update(files)
            .set({ expiresAt: now })
            .where(or(
                eq(files.id, id),
                f.prvwId ? eq(files.id, f.prvwId) : undefined
            ))
        .run();
    });
}
