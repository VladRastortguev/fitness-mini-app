import "dotenv/config";

import {
  ValidationPipe,
} from "@nestjs/common";

import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module.js";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix("api/v1");

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: false,
      },
    }),
  );

  const frontendOrigins = (
    process.env.FRONTEND_ORIGIN || "http://127.0.0.1:5173"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: frontendOrigins,
    credentials: true,
  });

  app.enableShutdownHooks();

  const port = Number(process.env.PORT || 3000);

  await app.listen(port);

  console.log(
    `Backend is running: http://127.0.0.1:${port}/api/v1`,
  );
}

await bootstrap();