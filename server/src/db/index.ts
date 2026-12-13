import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

import { DB_PATH } from "@/common/constant.js";

import * as schema from "./schema.js";

const sqlite = new Database(DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("synchronous = NORMAL");
sqlite.pragma("busy_timeout = 5000");

export const db = drizzle(sqlite, { schema, casing: "snake_case" });
export type DB = typeof db;
export type TX = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Conn = DB | TX;
