import "reflect-metadata";
// eslint-disable-next-line import/order -- env must load before the AppModule import below
import { config as loadEnv } from "dotenv";

import { resolve } from "node:path";
// dist/main.js → repo root is three levels up; from src/main.ts at runtime
// `__dirname` is `apps/etl/dist/`, so `../../../.env` lands on the repo .env.
loadEnv({ path: resolve(__dirname, "../../../.env") });

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

import { RssModule } from "./01-ingest/rss/rss.module";
import { DedupModule } from "./02-enrich/dedup/dedup.module";
import { ExtractionCostModule } from "./02-enrich/extraction-cost/extraction-cost.module";
import { LoaderModule } from "./02-enrich/loader/loader.module";
import { FeedModule } from "./03-discovery/feed/feed.module";
import { MarketModule } from "./03-discovery/market/market.module";
import { RankingModule } from "./03-discovery/ranking/ranking.module";
import { TracksModule } from "./03-discovery/tracks/tracks.module";
import { TelegramModule } from "./04-notify/telegram/telegram.module";
import { UsersModule } from "./04-notify/users/users.module";
import { AccountModule } from "./account/account.module";
import { MonitoringModule } from "./admin/monitoring/monitoring.module";
import { TaxonomyModule } from "./admin/taxonomy/taxonomy.module";
import { AppModule } from "./app.module";
import { ApplicationsModule } from "./applications/applications.module";
import { AuthModule } from "./platform/auth/auth.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: "*" });
  // Behind Railway's proxy, honor X-Forwarded-For so req.ip is the real client
  // IP — otherwise the rate limiter buckets every user under the proxy's IP
  // (and the strict /cv 5/min would apply globally). One hop = the platform edge.
  const httpInstance = app.getHttpAdapter().getInstance() as {
    set(setting: string, value: unknown): void;
  };
  httpInstance.set("trust proxy", 1);

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Metahunt API")
    .setDescription("Authenticated API for managing Metahunt account data and applications.")
    .setVersion("0.1.0")
    .addBearerAuth()
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig, {
    include: [
      AuthModule,
      AccountModule,
      ApplicationsModule,
      RssModule,
      LoaderModule,
      FeedModule,
      RankingModule,
      TracksModule,
      MarketModule,
      TelegramModule,
      UsersModule,
      MonitoringModule,
      TaxonomyModule,
      DedupModule,
      ExtractionCostModule,
    ],
  });
  SwaggerModule.setup("docs", app, swaggerDocument);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  new Logger("ETL").log(`HTTP server listening on http://localhost:${port}`);
  new Logger("ETL").log(`Swagger docs available at http://localhost:${port}/docs`);
}

void bootstrap();
