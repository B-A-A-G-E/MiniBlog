import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import publicRoutes from "./routes/read-public.js";
import manageReadRoutes from "./routes/read-manage.js";
import manageWriteRoutes from "./routes/write-manage.js";
import interactRoutes from "./routes/interact.js";

const articlesRoutes: FastifyPluginAsyncZod = async (app) => {
    await app.register(publicRoutes);
    await app.register(manageReadRoutes);
    await app.register(manageWriteRoutes);
    await app.register(interactRoutes);
};

export default articlesRoutes;
export const autoPrefix = "/articles";
