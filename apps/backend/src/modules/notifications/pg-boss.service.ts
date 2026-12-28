import {
  Injectable,
  Logger,
  OnApplicationShutdown,
} from "@nestjs/common";

import { PgBoss } from "pg-boss";

@Injectable()
export class PgBossService
  implements OnApplicationShutdown
{
  private readonly logger =
    new Logger(PgBossService.name);

  private boss: PgBoss | null = null;

  async start() {
    if (this.boss) {
      return this.boss;
    }

    const connectionString =
      process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error(
        "DATABASE_URL is required for pg-boss.",
      );
    }

    const boss = new PgBoss(
      connectionString,
    );

    boss.on("error", (error) => {
      this.logger.error(
        "pg-boss error.",
        error,
      );
    });

    await boss.start();

    this.boss = boss;

    return boss;
  }

  get instance() {
    if (!this.boss) {
      throw new Error(
        "pg-boss has not been started.",
      );
    }

    return this.boss;
  }

  async onApplicationShutdown() {
    if (!this.boss) return;

    await this.boss.stop();
    this.boss = null;
  }
}