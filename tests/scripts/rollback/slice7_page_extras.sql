DO $$
BEGIN
  IF EXISTS (SELECT FROM "PageExtra") THEN
    RAISE EXCEPTION 'slice7 rollback refused: "PageExtra" holds rows';
  END IF;
END $$;

DROP TABLE "PageExtra";
DROP TYPE "PageSectionKind";
