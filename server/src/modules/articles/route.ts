import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { readPublicRoutes, readManageRoutes, writeManageRoutes, interactRoutes } from "./routes/index.js";

const articlesRoutes: FastifyPluginAsyncZod = async (app) => {
    await app.register(readPublicRoutes);
    await app.register(readManageRoutes);
    await app.register(writeManageRoutes);
    await app.register(interactRoutes);
};

export default articlesRoutes;
export const autoPrefix = "/articles";
