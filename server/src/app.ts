import path from "node:path";

import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import multipart from "@fastify/multipart";
import autoload from "@fastify/autoload";
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from "fastify-type-provider-zod";

import { PROJ_ROOT } from "./common/constant.js";
import { NODE_ENV, MAX_FILE_SIZE, MAX_FILE_SIMO } from "./common/constant.js";
import { db, type DB } from "./db/index.js";

declare module "fastify" {
    interface FastifyInstance {
        db: DB
    }
}

export async function buildApp(database: DB = db) {
    const app = Fastify({
        logger: true,
        trustProxy: true
    }).withTypeProvider<ZodTypeProvider>();

    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);

    app.decorate("db", database);

    // 设置全局限流
    await app.register(rateLimit, {
        global: true,
        max: 600,
        timeWindow: "1 minute"
    });

    if (NODE_ENV === "dev") {
        // 静态注册
        await app.register(fastifyStatic, {
            root: path.join(PROJ_ROOT, "./public"),
            prefix: "/"
        });
    }

    // 文件上传限制
    await app.register(multipart, {
        limits: {
            fileSize: MAX_FILE_SIZE,
            files: MAX_FILE_SIMO
        },
    });

    // 注册插件
    await app.register(autoload, {
        dir: path.join(PROJ_ROOT, "./src/plugins"),
        encapsulate: false
    });

    // 注册路由
    await app.register(autoload, {
        dir: path.join(PROJ_ROOT, "./src/modules"),
        matchFilter: (p) => p.endsWith("route.ts"),
        options: { prefix: "/api" }
    });

    if (NODE_ENV === "dev") {
        app.get("/", async (req, reply) => {
            reply.redirect("/test-front/dev/index.html");
        });
    }
    
  return app;
}
