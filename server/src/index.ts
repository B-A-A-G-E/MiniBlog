import "dotenv/config";

import { PORT, HOST } from "./common/constant.js";
import { buildApp } from "@/app.js";

const app = await buildApp();

try {
    await app.listen({
        port: PORT,
        host: HOST
    });
} catch (err) {
    app.log.error(err);
    process.exit(1);
}
