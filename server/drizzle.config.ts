import "dotenv/config";
import { defineConfig } from "drizzle-kit"

const DB_PATH = process.env.DB_PATH;
if (!DB_PATH) throw new Error(`missing required env: DB_PATH`);

export default defineConfig({
	dialect: "sqlite",
	schema: "./src/db/schema.ts",
	out: "./migrations",
	casing: "snake_case",
	dbCredentials: { url: DB_PATH },
});
