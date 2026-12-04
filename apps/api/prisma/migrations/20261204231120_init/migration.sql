-- CreateTable
CREATE TABLE "apps" (
    "appid" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "dev" TEXT NOT NULL DEFAULT '',
    "release_year" INTEGER,
    "genre" TEXT NOT NULL,
    "store_genres" JSONB NOT NULL DEFAULT '[]',
    "tags" JSONB NOT NULL DEFAULT '{}',
    "rating" DOUBLE PRECISION,
    "positive" INTEGER NOT NULL DEFAULT 0,
    "negative" INTEGER NOT NULL DEFAULT 0,
    "med_mins" INTEGER NOT NULL DEFAULT 0,
    "avg_mins" INTEGER NOT NULL DEFAULT 0,
    "owners" TEXT,
    "owners_min" INTEGER NOT NULL DEFAULT 0,
    "desc" TEXT,
    "shots" JSONB NOT NULL DEFAULT '[]',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "apps_pkey" PRIMARY KEY ("appid")
);

-- CreateTable
CREATE TABLE "app_prices" (
    "appid" INTEGER NOT NULL,
    "region_cc" TEXT NOT NULL,
    "price_initial" DOUBLE PRECISION NOT NULL,
    "price_final" DOUBLE PRECISION NOT NULL,
    "discount_pct" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_prices_pkey" PRIMARY KEY ("appid","region_cc")
);

-- CreateTable
CREATE TABLE "price_history" (
    "id" BIGSERIAL NOT NULL,
    "appid" INTEGER NOT NULL,
    "region_cc" TEXT NOT NULL,
    "price_final" DOUBLE PRECISION NOT NULL,
    "discount_pct" INTEGER NOT NULL DEFAULT 0,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_relations" (
    "source_appid" INTEGER NOT NULL,
    "target_appid" INTEGER NOT NULL,
    "target_name" TEXT NOT NULL DEFAULT '',
    "source_type" TEXT NOT NULL,
    "rank" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_relations_pkey" PRIMARY KEY ("source_appid","target_appid","source_type")
);

-- CreateTable
CREATE TABLE "market_prices" (
    "appid" INTEGER NOT NULL,
    "market_hash_name" TEXT NOT NULL,
    "price_usd" DOUBLE PRECISION NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "market_prices_pkey" PRIMARY KEY ("appid","market_hash_name")
);

-- CreateTable
CREATE TABLE "profile_snapshots" (
    "steam_id" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "avatar_url" TEXT NOT NULL DEFAULT '',
    "games_count" INTEGER NOT NULL DEFAULT 0,
    "total_hours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "account_value_usd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "perfect_games" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_snapshots_pkey" PRIMARY KEY ("steam_id")
);

-- CreateIndex
CREATE INDEX "apps_genre_idx" ON "apps"("genre");

-- CreateIndex
CREATE INDEX "apps_updated_at_idx" ON "apps"("updated_at");

-- CreateIndex
CREATE INDEX "app_prices_region_cc_updated_at_idx" ON "app_prices"("region_cc", "updated_at");

-- CreateIndex
CREATE INDEX "price_history_appid_region_cc_recorded_at_idx" ON "price_history"("appid", "region_cc", "recorded_at");

-- CreateIndex
CREATE INDEX "app_relations_source_appid_source_type_idx" ON "app_relations"("source_appid", "source_type");

-- CreateIndex
CREATE INDEX "market_prices_appid_idx" ON "market_prices"("appid");

-- CreateIndex
CREATE INDEX "profile_snapshots_total_hours_idx" ON "profile_snapshots"("total_hours");

-- CreateIndex
CREATE INDEX "profile_snapshots_account_value_usd_idx" ON "profile_snapshots"("account_value_usd");

-- AddForeignKey
ALTER TABLE "app_prices" ADD CONSTRAINT "app_prices_appid_fkey" FOREIGN KEY ("appid") REFERENCES "apps"("appid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_appid_fkey" FOREIGN KEY ("appid") REFERENCES "apps"("appid") ON DELETE CASCADE ON UPDATE CASCADE;
