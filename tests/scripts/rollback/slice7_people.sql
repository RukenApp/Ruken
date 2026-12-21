DO $$
BEGIN
  IF EXISTS (SELECT FROM "PersonLimit") THEN
    RAISE EXCEPTION 'slice7 rollback refused: "PersonLimit" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "FriendSettings") THEN
    RAISE EXCEPTION 'slice7 rollback refused: "FriendSettings" holds rows';
  END IF;
END $$;

DROP TABLE "FriendSettings";
DROP TABLE "PersonLimit";
DROP TYPE "PersonLimitKind";
