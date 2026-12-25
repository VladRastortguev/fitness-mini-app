import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
} from "@nestjs/common";

import { db as prismaDb } from "./db.js";

@Injectable()
export class PrismaService
  implements OnModuleInit, OnApplicationShutdown
{
  readonly db = prismaDb;

  async onModuleInit(): Promise<void> {
    await this.db.connect();

    console.log("Prisma ORM 8 connected to PostgreSQL.");
  }

  /**
   * Выполняет настоящий запрос к таблице users.
   * Проверяет не только подключение, но и доступность
   * таблицы, созданной миграцией.
   */
  async checkConnection(): Promise<void> {
    const query = this.db.sql.public.users
      .select("id")
      .limit(1)
      .build();

    await this.db.query(query);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.close();

    console.log("Prisma ORM 8 connection closed.");
  }
}