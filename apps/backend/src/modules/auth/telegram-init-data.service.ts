import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";

import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

export interface TelegramUserData {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  languageCode: string | null;
}

@Injectable()
export class TelegramInitDataService {
  verify(initData: string): TelegramUserData {
    const botToken = process.env.BOT_TOKEN;

    if (!botToken) {
      throw new InternalServerErrorException(
        "Telegram BOT_TOKEN is not configured.",
      );
    }

    if (!initData || initData.length > 16384) {
      throw new UnauthorizedException("Invalid Telegram initData.");
    }

    const params = new URLSearchParams(initData);

    // Запрещаем повторяющиеся параметры.
    const keys = new Set<string>();

    for (const [key] of params.entries()) {
      if (keys.has(key)) {
        throw new UnauthorizedException(
          "Duplicate Telegram initData parameter.",
        );
      }

      keys.add(key);
    }

    const receivedHash = params.get("hash");

    if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
      throw new UnauthorizedException("Telegram hash is missing.");
    }

    // Формируем строку проверки согласно документации Telegram.
    const entries = Array.from(params.entries())
      .filter(([key]) => key !== "hash")
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

    const dataCheckString = entries
      .map(([key, value]) => `${key}=${value}`)
      .join("\n");

    const secretKey = createHmac("sha256", "WebAppData")
      .update(botToken)
      .digest();

    const calculatedHash = createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest();

    const providedHash = Buffer.from(receivedHash, "hex");

    if (
      providedHash.length !== calculatedHash.length ||
      !timingSafeEqual(providedHash, calculatedHash)
    ) {
      throw new UnauthorizedException(
        "Telegram initData signature is invalid.",
      );
    }

    // Проверяем время формирования initData.
    const authDateValue = params.get("auth_date");

    if (!authDateValue || !/^\d+$/.test(authDateValue)) {
      throw new UnauthorizedException("Invalid Telegram auth_date.");
    }

    const authDate = Number(authDateValue);

    if (!Number.isSafeInteger(authDate)) {
      throw new UnauthorizedException("Invalid Telegram auth_date.");
    }

    const now = Math.floor(Date.now() / 1000);

    const maxAge = Number(
      process.env.TELEGRAM_INIT_DATA_MAX_AGE_SECONDS || 86400,
    );

    if (
      !Number.isSafeInteger(maxAge) ||
      maxAge < 1 ||
      maxAge > 604800
    ) {
      throw new InternalServerErrorException(
        "Invalid TELEGRAM_INIT_DATA_MAX_AGE_SECONDS configuration.",
      );
    }

    const age = now - authDate;

    // Допускаем небольшое расхождение системных часов.
    if (age < -60 || age > maxAge) {
      throw new UnauthorizedException(
        "Telegram initData has expired.",
      );
    }

    // Извлекаем пользователя только после проверки подписи.
    const rawUser = params.get("user");

    if (!rawUser) {
      throw new UnauthorizedException(
        "Telegram user data is missing.",
      );
    }

    let parsedUser: unknown;

    try {
      parsedUser = JSON.parse(rawUser);
    } catch {
      throw new UnauthorizedException(
        "Telegram user data is invalid.",
      );
    }

    if (
      typeof parsedUser !== "object" ||
      parsedUser === null
    ) {
      throw new UnauthorizedException(
        "Telegram user data is invalid.",
      );
    }

    const user = parsedUser as Record<string, unknown>;

    const id = String(user.id ?? "");

    if (!/^\d+$/.test(id) || BigInt(id) <= 0n) {
      throw new UnauthorizedException(
        "Telegram user ID is invalid.",
      );
    }

    if (
      typeof user.first_name !== "string" ||
      user.first_name.trim().length === 0
    ) {
      throw new UnauthorizedException(
        "Telegram first name is invalid.",
      );
    }

    const lastName =
      typeof user.last_name === "string"
        ? user.last_name
        : null;

    const username =
      typeof user.username === "string"
        ? user.username
        : null;

    const languageCode =
      typeof user.language_code === "string"
        ? user.language_code
        : null;

    return {
      id,
      firstName: user.first_name,
      lastName,
      username,
      languageCode,
    };
  }
}