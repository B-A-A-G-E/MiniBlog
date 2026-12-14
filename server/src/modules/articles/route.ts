import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { z } from "zod/v4";

import {
    slugParamSchema,
    articleIdParamSchema,
    articleVerQuerySchema, optionalArticleVerQuerySchema,
    articleQuerySchema,
    articleSearchQuerySchema,
    articleManageQuerySchema,

    publicArticleRespSchema,
    publicArticleVersRespSchema,
    
    articleVersRespSchema,
    articleRespSchema,

    createArticleBodySchema,
    createDraftBodySchema,
    updateArticleBodySchema
} from "@Blog/shared/articles/schema.js";
import { offsetQuerySchema } from "@Blog/shared/schema.js";

import {
    getPublicArticleMeta,
    getPublicArticleVers,
    getPublicArticleContent,
    selectPublicArticlesByAuthor,
    searchPublicArticles,

    getArticleMeta,
    getArticleVers,
    getArticleContent,
    selectArticlesByStatus,

    createArticle,
    submitVer,
    createDraft,
    updateArticle,
    changeArticleVisible,
    setArticleTrashed
} from "./service/index.js";

const articlesRoutes: FastifyPluginAsyncZod = async (app) => {
    app.get("/:slug", {
        schema: {
            params: slugParamSchema,
            querystring: optionalArticleVerQuerySchema,
            response: {
                200: publicArticleRespSchema
            }
        }
    }, async (req) => {
        return getPublicArticleMeta(app.db, req.params.slug, req.query.ver);
    });

    app.get("/:slug/versions", {
        schema: {
            params: slugParamSchema,
            querystring: offsetQuerySchema,
            response: {
                200: publicArticleVersRespSchema
            }
        }
    }, async (req) => {
        return getPublicArticleVers(app.db, req.params.slug, req.query);
    });

    app.get("/:slug/content", {
        schema: {
            params: slugParamSchema,
            querystring: articleVerQuerySchema,
            response: {
                200: z.string()
            }
        }
    }, async (req) => {
        return await getPublicArticleContent(app.db, req.params.slug, req.query.ver);
    });

    app.get("/", {
        schema: {
            querystring: articleQuerySchema
        }
    }, async (req) => {
        return selectPublicArticlesByAuthor(app.db, req.query);
    });

    app.get("/search", {
        schema: {
            querystring: articleSearchQuerySchema
        }
    }, async (req) => {
        return searchPublicArticles(app.db, req.query);
    });

    app.get("/manage/:aid", {
        preHandler: app.authenticate,
        schema: {
            params: articleIdParamSchema,
            querystring: optionalArticleVerQuerySchema,
            response: {
                200: articleRespSchema
            }
        }
    }, async (req) => {
        return getArticleMeta(app.db, req.params.aid, req.user!.id, req.query.ver);
    });

    app.get("/manage/:aid/versions", {
        preHandler: app.authenticate,
        schema: {
            params: articleIdParamSchema,
            querystring: offsetQuerySchema,
            response: {
                200: articleVersRespSchema
            }
        }
    }, async (req) => {
        return getArticleVers(app.db, req.params.aid, req.query, req.user!.id);
    });

    app.get("/manage/:aid/content", {
        preHandler: app.authenticate,
        schema: {
            params: articleIdParamSchema,
            querystring: articleVerQuerySchema,
            response: {
                200: z.string()
            }
        }
    }, async (req) => {
        return await getArticleContent(app.db, req.params.aid, req.query.ver, req.user!.id);
    });

    app.get("/manage", {
        preHandler: app.authenticate,
        schema: {
            querystring: articleManageQuerySchema
        }
    }, async (req) => {
        return selectArticlesByStatus(app.db, req.query, req.user!.id);
    });

    app.post("/manage", {
        preHandler: app.authenticate,
        schema: {
            body: createArticleBodySchema
        }
    }, async (req) => {
        return createArticle(app.db, req.body, req.user!.id);
    });

    app.post("/manage/:aid/submit", {
        preHandler: app.authenticate,
        schema: {
            params: articleIdParamSchema
        }
    }, async (req) => {
        submitVer(app.db, req.params.aid, req.user!.id);
        return { ok: true };
    });

    app.post("/manage/:aid/draft", {
        preHandler: app.authenticate,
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
        schema: {
            params: articleIdParamSchema,
            querystring: optionalArticleVerQuerySchema,
            body: updateArticleBodySchema
        }
    }, async (req) => {
        await updateArticle(app.db, req.params.aid, req.body, req.user!.id);
        return { ok: true };
    });

    app.patch("/manage/:aid/vis", {
        preHandler: app.authenticate,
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
        schema: {
            params: articleIdParamSchema
        }
    }, async (req) => {
        setArticleTrashed(app.db, req.params.aid, true, req.user!.id);
        return { ok: true };
    });

    app.post("/manage/:aid/restore", {
        preHandler: app.authenticate,
        schema: {
            params: articleIdParamSchema
        }
    }, async (req) => {
        setArticleTrashed(app.db, req.params.aid, false, req.user!.id);
        return { ok: true };
    });
};

export default articlesRoutes;
export const autoPrefix = "/articles";
