// server/vitest.config.ts
import { defineConfig } from "vitest/config";
import path from "node:path";
import dotenv from "dotenv";

const rootDir = import.meta.dirname;  // 替代 __dirname
dotenv.config({ path: path.resolve(rootDir, ".env") });
console.log("alias @ ->", path.resolve(rootDir, "src"));
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
    server: {
      deps: {
        inline: [/src/],  // 强制 src 下的所有模块走 Vite 解析
      },
    },
  },
  resolve: {
    alias: { "@": path.resolve(rootDir, "src") },
  },
});
