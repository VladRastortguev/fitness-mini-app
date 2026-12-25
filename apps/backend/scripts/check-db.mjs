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

const contract = contractFromJson(contractJson);

const db = postgres({
  contract,
  url: databaseUrl,
});

let connected = false;

try {
  await db.connect();

  connected = true;

  const query = db.sql.public.users
    .select("id")
    .limit(1)
    .build();

  const rows = await db.query(query);

  console.log("Успешное подключение к PostgreSQL через Prisma ORM 8.");
  console.log("Таблица public.users доступна для запросов.");
  console.log(`Получено строк: ${rows.length}`);
} catch (error) {
  console.error("Проверка PostgreSQL завершилась ошибкой.");

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
} finally {
  if (connected) {
    await db.close();
  }
}