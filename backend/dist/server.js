"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
async function start() {
    const app = await (0, app_1.buildApp)();
    try {
        await app.listen({ port: env_1.env.PORT, host: "0.0.0.0" });
        app.log.info(`API ativa em ${env_1.env.API_BASE_URL}`);
    }
    catch (error) {
        app.log.error(error);
        process.exit(1);
    }
}
start();
