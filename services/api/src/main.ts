import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import type { NextFunction, Request, Response } from "express";
import "reflect-metadata";
import { AppModule } from "./app.module.js";
import { loadConfig } from "./config.js";

async function bootstrap(): Promise<void> {
  const config = loadConfig(process.env);
  const app = await NestFactory.create(AppModule, { bodyParser: true });

  app.use(helmet());
  app.use((request: Request, response: Response, next: NextFunction) => {
    const requestId = request.header("x-request-id") ?? randomUUID();
    response.setHeader("x-request-id", requestId);
    next();
  });
  app.enableCors({
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    origin: config.corsOrigins,
  });
  app.enableShutdownHooks();

  const openApiConfig = new DocumentBuilder()
    .setTitle("Walkies API")
    .setDescription("Release 1 mobile and organiser BFF")
    .setVersion("0.1.0")
    .addBearerAuth({ type: "http", scheme: "bearer", bearerFormat: "JWT" })
    .build();
  const document = SwaggerModule.createDocument(app, openApiConfig);

  if (process.env.OPENAPI_OUTPUT) {
    await writeFile(process.env.OPENAPI_OUTPUT, JSON.stringify(document, null, 2), "utf8");
  }

  if (config.nodeEnvironment !== "production") {
    SwaggerModule.setup("docs", app, document);
  }

  await app.listen(config.port, "0.0.0.0");
}

void bootstrap();