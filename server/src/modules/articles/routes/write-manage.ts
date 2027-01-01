import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { z } from "zod/v4";

import {
    articleIdParamSchema,

    createArticleBodySchema,
    createDraftBodySchema,
    updateArticleBodySchema
} from "@Blog/shared/articles/schemas/index.js";
import {
    articleIdSchema
} from "@Blog/shared/schema.js";

import {
    createArticle,
    submitVer,
    createDraft,
    updateArticle,
    changeArticleVisible,
    setArticleTrashed
} from "../service/index.js";

const writeManageRoutes: FastifyPluginAsyncZod = async (app) => {
    app.post("/manage", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            body: createArticleBodySchema,
            response: {
                200: articleIdSchema
            }
        }
    }, async (req) => {
        return createArticle(app.db, req.body, req.user!.id);
    });

    app.post("/manage/:aid/submit", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema
        }
    }, async (req) => {
        submitVer(app.db, req.params.aid, req.user!.id);
        return { ok: true };
    });

    app.post("/manage/:aid/draft", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            body: createDraftBodySchema
        }
    }, async (req) => {
        await createDraft(app.db, req.params.aid, req.body, req.user!.id);
        return { ok: true };
    });

    app.patch("/manage/:aid", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            body: updateArticleBodySchema
        }
    }, async (req) => {
        await updateArticle(app.db, req.params.aid, req.body, req.user!.id);
        return { ok: true };
    });

    app.patch("/manage/:aid/vis", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            body: z.object({ vis: z.boolean() })
        }
    }, async (req) => {
        changeArticleVisible(app.db, req.params.aid, req.body.vis, req.user!.id);
        return { ok: true };
    });

    app.delete("/manage/:aid", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema,
            querystring: z.object({ force: z.stringbool().default(false) })
        }
    }, async (req) => {
        setArticleTrashed(app.db, req.params.aid, true, req.query.force, req.user!.id);
        return { ok: true };
    });

    app.post("/manage/:aid/restore", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: {
            params: articleIdParamSchema
        }
    }, async (req) => {
        setArticleTrashed(app.db, req.params.aid, false, false, req.user!.id);
        return { ok: true };
    });
};

export default writeManageRoutes;
