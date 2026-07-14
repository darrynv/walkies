import { readFileSync } from "node:fs";
import { Injectable, OnApplicationShutdown } from "@nestjs/common";
import postgres, { type Sql } from "postgres";
import { loadConfig } from "../config.js";

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  readonly sql: Sql;

  constructor() {
    const config = loadConfig(process.env);
    const certificateAuthority = readFileSync(config.databaseCaCertPath, "utf8");
    this.sql = postgres(config.databaseUrl, {
      connect_timeout: 10,
      idle_timeout: 20,
      max: 10,
      prepare: false,
      ssl: { ca: certificateAuthority, rejectUnauthorized: true },
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.sql.end({ timeout: 5 });
  }
}