import { ServiceUnavailableException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";

import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { PrismaService } from "./prisma/prisma.service.js";

describe("AppController", () => {
  let appController: AppController;
  let checkConnection: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    checkConnection = vi.fn().mockResolvedValue(undefined);

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: PrismaService,
          useValue: {
            checkConnection,
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe("health", () => {
    it("should return backend health status", () => {
      expect(appController.getHealth()).toEqual({
        status: "ok",
        service: "fitness-mini-app-backend",
      });
    });
  });

  describe("readiness", () => {
    it("should return database readiness", async () => {
      await expect(appController.getReadiness()).resolves.toEqual({
        status: "ok",
        database: "ok",
      });

      expect(checkConnection).toHaveBeenCalledOnce();
    });

    it("should return service unavailable when database fails", async () => {
      checkConnection.mockRejectedValueOnce(
        new Error("Database unavailable"),
      );

      await expect(
        appController.getReadiness(),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });
});