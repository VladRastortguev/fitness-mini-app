import { INestApplication } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";

import request from "supertest";
import { App } from "supertest/types.js";

import { AppModule } from "../src/app.module.js";

describe("AppController (e2e)", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix("api/v1");

    await app.init();
  });

  it("/api/v1/health (GET)", () => {
    return request(app.getHttpServer())
      .get("/api/v1/health")
      .expect(200)
      .expect({
        status: "ok",
        service: "fitness-mini-app-backend",
      });
  });

  it("/api/v1/health/ready (GET)", () => {
    return request(app.getHttpServer())
      .get("/api/v1/health/ready")
      .expect(200)
      .expect({
        status: "ok",
        database: "ok",
      });
  });

  afterAll(async () => {
    await app.close();
  });
});