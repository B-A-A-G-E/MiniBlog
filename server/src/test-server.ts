import "dotenv/config";

import { HOST, PORT } from "@/common/constant.js";

import { buildApp } from "./app.js";
import { createTestDb } from "./db/test-helpers.js";
import { users } from "./db/schema.js";

const ctx = createTestDb();

// 预先插入数据

ctx.db.insert(users).values({
    id: "0190f3c2-0000-7000-8000-000000000001",
    email: "seed1@example.com",
    nickname: "seed-user1",
    pwdHash: "$2b$10$SnTmh8fxivuKBCexK8DxbOdMhcRy2bBuou6uMhacGUoYAOoRSK4Ke",
}).run();

ctx.db.insert(users).values({
    id: "0190f3c2-0000-7000-8000-000000000002",
    email: "seed2@example.com",
    nickname: "seed-user2",
    pwdHash: "$2b$10$wHZYSKQ4bJyYpCFmn4rG1uaT8cuaMEPWaNb1ctelgWmEFbu13H2Di",
}).run();

ctx.db.insert(users).values({
    id: "0190f3c2-0000-7000-8000-000000000003",
    email: "seed3@example.com",
    nickname: "seed-user3",
    pwdHash: "$2b$10$AFJrGwAkVEPsVTo4sjyUmOqSHuIb05wX..194VsqvW4PYH6/FZ4yK",
}).run();

// 预先插入数据

const app = await buildApp(ctx.db);

await app.listen({ port: PORT, host: HOST });
console.log(`Test server on http://${HOST}:${PORT} (in-memory DB)`);
