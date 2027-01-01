import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import {
    articleAssmtBodySchema,
    slugParamSchema
} from "@Blog/shared/articles/schemas/index.js";
import { updateArticleAssmt } from "../service/assmt.js";

const interactRoutes: FastifyPluginAsyncZod = async (app) => {
    app.put("/:slug/assmts", {
        preHandler: app.authenticate,
        config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
        schema: {
            params: slugParamSchema,
            body: articleAssmtBodySchema,
        }
    }, async (req) => {
        updateArticleAssmt(app.db, req.params.slug, req.body, req.user!.id);
        return { ok: true };
    });
};

export default interactRoutes;
