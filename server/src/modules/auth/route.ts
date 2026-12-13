import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import {
    captchaRespSchema,
    sendCodeBodySchema,
    regBodySchema, regRespSchema,
    loginBodySchema, loginRespSchema,
    retrievePwdBodySchema,
    logoutBodySchema,
    unregBodySchema,
    refreshBodySchema, refreshRespSchema
} from "@blog/shared/auth/schema.js";
import {
    generateCaptcha,
    sendCode,
    register,
    login,
    retrievePwd,
    logout,
    unregister,
    refresh
} from "./service/index.js";

const authRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/captcha", {
        config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        schema: {
            response: {
                200: captchaRespSchema
            }
        }
    }, async () => {
        return generateCaptcha();
    });

    app.post("/send-code", {
        config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
        schema: {
            body: sendCodeBodySchema
        }
    }, async (req, reply) => {
        await sendCode(app.db, req.body);
        reply.code(202).send({ ok: true });
    });

    app.post("/register", {
        config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
        schema: {
            body: regBodySchema,
            response: {
                201: regRespSchema
            }
        }
    }, async (req) => {
        return await register(app.db, req.body);
    });

    app.post("/login", {
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            body: loginBodySchema,
            response: {
                200: loginRespSchema
            }
        }
    }, async (req) => {
        return await login(app.db, req.body);
    });
    
    app.post("/retrieve-pwd", {
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            body: retrievePwdBodySchema
        }
    }, async (req) => {
        await retrievePwd(app.db, req.body);
        return { ok: true };
    });

    app.post("/logout", {
        preHandler: app.authenticate,
        schema: {
            body: logoutBodySchema
        }
    }, async (req) => {
        await logout(app.db, req.user!.id, req.body);
        return { ok: true };
    });

    app.post("/unregister", {
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        preHandler: app.authenticate,
        schema: {
            body: unregBodySchema
        }
    }, async (req) => {
        await unregister(app.db, req.user!.id, req.body);
        return { ok: true };
    });

    app.post("/refresh", {
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            body: refreshBodySchema,
            response: {
                200: refreshRespSchema
            }
        }
    }, async (req) => {
        return await refresh(app.db, req.body);
    });
};

export default authRoutes;
export const autoPrefix = "/auth";
