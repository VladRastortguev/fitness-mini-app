import "dotenv/config";

import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import contractJson from "../src/prisma/contract.json" with {
  type: "json",
};

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error("Ошибка: переменная DATABASE_URL не задана.");
  process.exit(1);
}

const db = postgres({
  contract: contractFromJson(contractJson),
  url: databaseUrl,
});

try {
  await db.connect();

  console.log("Успешное подключение к PostgreSQL через Prisma ORM 8.");
} catch (error) {
  console.error("Не удалось подключиться к PostgreSQL.");

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
} finally {
  await db.close();
}