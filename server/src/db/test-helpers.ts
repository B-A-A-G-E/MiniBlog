// ai generated
import BetterSqlite3 from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import * as schema from "./schema.js";

type SqliteInstance = InstanceType<typeof BetterSqlite3>;

export function createTestDb(): {
    db: ReturnType<typeof drizzle<typeof schema>>;
    sqlite: SqliteInstance;
    close: () => void;
} {
    const sqlite = new BetterSqlite3(":memory:");
    sqlite.pragma("foreign_keys = ON");

    const db = drizzle(sqlite, { schema, casing: "snake_case" });
    migrate(db, { migrationsFolder: "./migrations" });

    return { db, sqlite, close: () => sqlite.close() };
}
