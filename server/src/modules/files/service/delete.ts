import { eq, or } from "drizzle-orm";

import type { UserId } from "@Blog/shared/users/schema.js";
import type { FileId } from "@Blog/shared/files/schema.js";

import type { Conn } from "@/db/index.js";
import { files } from "@/db/schema.js";

import { ForbiddenError } from "@/common/error.js";
import { FileNotExistsError } from "../error.js";

export function deleteFileById(conn: Conn, id: FileId, uploaderId: UserId) {
    conn.transaction(tx => {
        const f = tx
            .select({
                uploaderId: files.uploaderId,
                prvwId: files.prvwId,
                isPrvw: files.isPrvw
            })
            .from(files)
            .where(eq(files.id, id))
        .get();
        
        if (!f) throw new FileNotExistsError();
        if (f.uploaderId !== uploaderId) throw new ForbiddenError();

        if (f.isPrvw) {
            tx.delete(files)
                .where(eq(files.prvwId, id))
            .run();
        } // 若是预览图，删除原图
        
        tx.delete(files)
            .where(or(
                eq(files.id, id),
                f.prvwId ? eq(files.id, f.prvwId) : undefined
            ))
        .run();
    });
}
