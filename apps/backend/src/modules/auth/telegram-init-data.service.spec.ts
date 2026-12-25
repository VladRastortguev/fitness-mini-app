import { UnauthorizedException } from "@nestjs/common";

import { createHmac } from "node:crypto";

import { TelegramInitDataService } from "./telegram-init-data.service.js";

const BOT_TOKEN = "123456789:TEST_TOKEN_FOR_UNIT_TESTS";

function createSignedInitData(authDate: number): string {
  const params = new URLSearchParams();

  params.set("auth_date", String(authDate));
  params.set("query_id", "test-query-id");

  params.set(
    "user",
    JSON.stringify({
      id: 123456789,
      first_name: "Test",
      last_name: "User",
      username: "test_user",
      language_code: "ru",
    }),
  );

  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData")
    .update(BOT_TOKEN)
    .digest();

  const hash = createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  params.set("hash", hash);

  return params.toString();
}

describe("TelegramInitDataService", () => {
  let service: TelegramInitDataService;

  beforeEach(() => {
    process.env.BOT_TOKEN = BOT_TOKEN;
    process.env.TELEGRAM_INIT_DATA_MAX_AGE_SECONDS = "600";

    service = new TelegramInitDataService();
  });

  afterEach(() => {
    delete process.env.BOT_TOKEN;
    delete process.env.TELEGRAM_INIT_DATA_MAX_AGE_SECONDS;
  });

  it("should accept valid Telegram initData", () => {
    const now = Math.floor(Date.now() / 1000);

    const result = service.verify(
      createSignedInitData(now),
    );

    expect(result).toEqual({
      id: "123456789",
      firstName: "Test",
      lastName: "User",
      username: "test_user",
      languageCode: "ru",
    });
  });

  it("should reject modified initData", () => {
    const now = Math.floor(Date.now() / 1000);

    const signedData = createSignedInitData(now);

    const modifiedData = signedData.replace(
      "test-query-id",
      "modified-query-id",
    );

    expect(() => service.verify(modifiedData)).toThrow(
      UnauthorizedException,
    );
  });

  it("should reject expired initData", () => {
    const now = Math.floor(Date.now() / 1000);

    const expiredData = createSignedInitData(now - 601);

    expect(() => service.verify(expiredData)).toThrow(
      UnauthorizedException,
    );
  });
});