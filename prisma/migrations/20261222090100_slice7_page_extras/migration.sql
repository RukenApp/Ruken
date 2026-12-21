SET LOCAL lock_timeout = '5s';

CREATE TYPE "PageSectionKind" AS ENUM ('links', 'activity', 'reposts', 'reviews', 'games');

CREATE TABLE "PageExtra" (
    "pageId" TEXT NOT NULL,
    "bannerKey" TEXT,
    "sections" "PageSectionKind"[],
    "changedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PageExtra_pkey" PRIMARY KEY ("pageId")
);

CREATE UNIQUE INDEX "PageExtra_bannerKey_key" ON "PageExtra"("bannerKey");

ALTER TABLE "PageExtra" ADD CONSTRAINT "PageExtra_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "MakerPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PageExtra" ADD CONSTRAINT "PageExtra_bannerKey_check"
    CHECK ("bannerKey" IS NULL OR "bannerKey" ~ '^pages/banners/[0-9a-f]{16}\.(jpg|png|webp)$');

ALTER TABLE "PageExtra" ADD CONSTRAINT "PageExtra_sections_check"
    CHECK ("sections" IS NULL OR cardinality("sections") BETWEEN 0 AND 5);
