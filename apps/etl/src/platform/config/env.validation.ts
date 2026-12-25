type RawEnv = Record<string, unknown>;

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`PORT must be an integer in range 1..65535, got "${value}"`);
  }
  return parsed;
}

function parseIntInRange(
  name: string,
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer in range ${min}..${max}, got "${value}"`);
  }
  return parsed;
}

function assertPostgresUrl(name: string, value: string): void {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid URL, got "${value}"`);
  }

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error(`${name} must start with postgres:// or postgresql://`);
  }
}

function assertUrl(name: string, value: string): void {
  try {
    new URL(value);
  } catch {
    throw new Error(`${name} must be a valid URL, got "${value}"`);
  }
}

export function validateEnv(config: RawEnv): RawEnv {
  const nodeEnv = asString(config.NODE_ENV) ?? "development";
  if (!["development", "test", "production", "local"].includes(nodeEnv)) {
    throw new Error(`NODE_ENV must be one of development|test|production|local, got "${nodeEnv}"`);
  }

  const port = parsePort(asString(config.PORT), 3000);

  const databaseUrl = asString(config.DATABASE_URL);
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  assertPostgresUrl("DATABASE_URL", databaseUrl);

  // NODE_ENV=local forces the Temporal client to the docker-compose stack regardless
  // of TEMPORAL_* values in .env. Lets Cloud creds stay in .env without bleeding into
  // local dev (which would split-brain workflows between local and Cloud workers).
  const isLocal = nodeEnv === "local";
  const temporalAddress = isLocal
    ? "localhost:7233"
    : (asString(config.TEMPORAL_ADDRESS) ?? "localhost:7233");
  const temporalNamespace = isLocal
    ? "default"
    : (asString(config.TEMPORAL_NAMESPACE) ?? "default");
  const temporalTaskQueue = asString(config.TEMPORAL_TASK_QUEUE) ?? "rss-ingest";
  const temporalMaxConcurrentActivities = parseIntInRange(
    "TEMPORAL_MAX_CONCURRENT_ACTIVITIES",
    asString(config.TEMPORAL_MAX_CONCURRENT_ACTIVITIES),
    10,
    1,
    100,
  );
  // Temporal Cloud uses API-key auth (newer mode) — when set we enable TLS automatically.
  // Empty string means "local plaintext mode" (matches the default `localhost:7233`).
  const temporalApiKey = isLocal ? "" : (asString(config.TEMPORAL_API_KEY) ?? "");

  // Hourly RSS ingest schedule cadence (within the 06:00–22:00 Europe/Kyiv window).
  // 1..16 keeps at least two firings/day inside the window (start=6, end=22).
  const rssIngestIntervalHours = parseIntInRange(
    "RSS_INGEST_INTERVAL_HOURS",
    asString(config.RSS_INGEST_INTERVAL_HOURS),
    1,
    1,
    16,
  );

  const storageEndpoint = asString(config.STORAGE_ENDPOINT) ?? "http://localhost:9000";
  const storageBucket = asString(config.STORAGE_BUCKET) ?? "rss-payloads";
  const storageAccessKey = asString(config.STORAGE_ACCESS_KEY) ?? "metahunt";
  const storageSecretKey = asString(config.STORAGE_SECRET_KEY) ?? "metahunt123";
  const storageRegion = asString(config.STORAGE_REGION) ?? "us-east-1";
  assertUrl("STORAGE_ENDPOINT", storageEndpoint);

  const proxyUrl = asString(config.PROXY_URL) || undefined;
  // Not assertUrl: its error echoes the value, and this one carries credentials.
  if (proxyUrl && !URL.canParse(proxyUrl)) {
    throw new Error("PROXY_URL must be a valid URL (http://user:pass@host:port)");
  }

  const openaiApiKey = asString(config.OPENAI_API_KEY) ?? "";
  const openaiModel = asString(config.OPENAI_MODEL) ?? "gpt-4o-mini";

  const validProviders = ["baml", "placeholder"] as const;
  const rawProvider = asString(config.EXTRACTOR_PROVIDER) ?? "placeholder";
  if (!(validProviders as readonly string[]).includes(rawProvider)) {
    throw new Error(
      `EXTRACTOR_PROVIDER must be one of ${validProviders.join("|")}, got "${rawProvider}"`,
    );
  }
  const extractorProvider = rawProvider as (typeof validProviders)[number];

  if (extractorProvider === "baml" && openaiApiKey.length === 0) {
    throw new Error(
      "OPENAI_API_KEY is required when EXTRACTOR_PROVIDER=baml " +
        "(BAML routes through the OpenAI client by default)",
    );
  }

  // Optional: empty string disables the Telegram poller (the bot module logs a
  // warning and stays dormant) so the app boots fine before the token is set.
  // The bot @username is derived from the token via getMe — no separate var.
  const telegramBotToken = asString(config.TELEGRAM_BOT_TOKEN) ?? "";

  // Public origin this service is reachable at — used to build absolute
  // `/go/:id` apply-redirect links in Telegram digests (Telegram needs absolute
  // URLs). Defaults to the local port for dev; set to the deployed domain in prod.
  const publicBaseUrl = asString(config.PUBLIC_BASE_URL) ?? `http://localhost:${port}`;
  assertUrl("PUBLIC_BASE_URL", publicBaseUrl);

  // Public origin of the marketing site (the Next.js web app, a different domain
  // than this service). Used for the direct "open metahunt" link in the Telegram
  // /start reply. Defaults to the local web dev port; set to the deployed domain.
  const webBaseUrl = asString(config.WEB_BASE_URL) ?? "http://localhost:4000";
  assertUrl("WEB_BASE_URL", webBaseUrl);

  // Optional: empty key keeps the AnalyticsService dormant (logs a warning and
  // no-ops every event) so local/test/CI never ship data to PostHog — same
  // shape as the dormant Telegram bot above. Host defaults to PostHog EU since
  // the product is EU-facing (Kyiv); override for self-host or US.
  const analyticsTestTraffic = asString(config.ANALYTICS_TEST_TRAFFIC) ?? "false";
  if (analyticsTestTraffic !== "true" && analyticsTestTraffic !== "false") {
    throw new Error(`ANALYTICS_TEST_TRAFFIC must be true or false, got "${analyticsTestTraffic}"`);
  }
  const posthogApiKey = asString(config.POSTHOG_API_KEY) ?? "";
  const posthogHost = asString(config.POSTHOG_HOST) ?? "https://eu.i.posthog.com";
  assertUrl("POSTHOG_HOST", posthogHost);

  // Optional: the analytics-page endpoints (apps/etl/src/admin/analytics-page)
  // read these at runtime to run HogQL queries against PostHog's private query
  // API. Empty keeps PostHogQueryClient.isAvailable() false — the endpoints
  // return `{ available: false }` rather than throwing, same dormant shape as
  // the vars above. Never throw here: this app must still boot with them unset.
  const posthogPersonalApiKey = asString(config.POSTHOG_PERSONAL_API_KEY) ?? "";
  const posthogPrivateHost = asString(config.POSTHOG_PRIVATE_HOST) ?? "";
  const posthogProjectId = asString(config.POSTHOG_PROJECT_ID) ?? "";
  if (posthogPrivateHost.length > 0) {
    assertUrl("POSTHOG_PRIVATE_HOST", posthogPrivateHost);
  }

  // Session JWT signing secret. Required in production; a fixed insecure default
  // keeps local/test/CI booting without ceremony (tokens never leave the machine).
  const rawJwtSecret = asString(config.JWT_SECRET) ?? "";
  if (nodeEnv === "production" && rawJwtSecret.length === 0) {
    throw new Error("JWT_SECRET is required in production");
  }
  const jwtSecret = rawJwtSecret.length > 0 ? rawJwtSecret : "dev-insecure-jwt-secret-change-me";

  // CSV of Telegram user ids granted the 'admin' role at login. Empty = no admins.
  const adminTelegramIds = asString(config.ADMIN_TELEGRAM_IDS) ?? "";

  // Audience for Google ID-token verification. Empty = Google login is dormant
  // (the endpoint 503s), same shape as the dormant bot and PostHog above.
  const googleClientId = asString(config.GOOGLE_CLIENT_ID) ?? "";

  // Alerts v2 rollout (md/journal/migrations/alerts.md §13). v1 stays the
  // default; the canary list moves single chats to v2 while the engine is v1.
  const alertsEngine = asString(config.ALERTS_ENGINE) ?? "v1";
  if (alertsEngine !== "v1" && alertsEngine !== "v2") {
    throw new Error(`ALERTS_ENGINE must be v1 or v2, got "${alertsEngine}"`);
  }
  const alertsV2ChatIds = asString(config.ALERTS_V2_CHAT_IDS) ?? "";
  // Outside production the bot only talks to these chats, so a restored prod
  // copy can never message a real subscriber from a local run.
  const alertsDevChatAllowlist = asString(config.ALERTS_DEV_CHAT_ALLOWLIST) ?? "";
  const metricsToken = asString(config.METRICS_TOKEN) ?? "";

  // Observability /metrics bearer token. Required in production to protect
  // business telemetry, AI extraction costs, and RED metrics from unauthenticated scraping.
  if (nodeEnv === "production" && metricsToken.trim().length === 0) {
    throw new Error("METRICS_TOKEN is required in production");
  }

  return {
    ...config,
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    TEMPORAL_ADDRESS: temporalAddress,
    TEMPORAL_NAMESPACE: temporalNamespace,
    TEMPORAL_TASK_QUEUE: temporalTaskQueue,
    TEMPORAL_MAX_CONCURRENT_ACTIVITIES: temporalMaxConcurrentActivities,
    TEMPORAL_API_KEY: temporalApiKey,
    RSS_INGEST_INTERVAL_HOURS: rssIngestIntervalHours,
    STORAGE_ENDPOINT: storageEndpoint,
    STORAGE_BUCKET: storageBucket,
    STORAGE_ACCESS_KEY: storageAccessKey,
    STORAGE_SECRET_KEY: storageSecretKey,
    STORAGE_REGION: storageRegion,
    PROXY_URL: proxyUrl,
    OPENAI_API_KEY: openaiApiKey,
    OPENAI_MODEL: openaiModel,
    EXTRACTOR_PROVIDER: extractorProvider,
    TELEGRAM_BOT_TOKEN: telegramBotToken,
    PUBLIC_BASE_URL: publicBaseUrl,
    WEB_BASE_URL: webBaseUrl,
    ANALYTICS_TEST_TRAFFIC: analyticsTestTraffic,
    POSTHOG_API_KEY: posthogApiKey,
    POSTHOG_HOST: posthogHost,
    POSTHOG_PERSONAL_API_KEY: posthogPersonalApiKey,
    POSTHOG_PRIVATE_HOST: posthogPrivateHost,
    POSTHOG_PROJECT_ID: posthogProjectId,
    JWT_SECRET: jwtSecret,
    ADMIN_TELEGRAM_IDS: adminTelegramIds,
    GOOGLE_CLIENT_ID: googleClientId,
    ALERTS_ENGINE: alertsEngine,
    ALERTS_V2_CHAT_IDS: alertsV2ChatIds,
    ALERTS_DEV_CHAT_ALLOWLIST: alertsDevChatAllowlist,
    METRICS_TOKEN: metricsToken,
  };
}
