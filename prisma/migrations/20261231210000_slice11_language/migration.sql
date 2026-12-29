-- The language someone picked, so Ruken, its emails and its texts use it wherever they sign in. Null until they pick one.
-- The Worker before it leaves the column alone.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "language" TEXT;

ALTER TABLE "User" ADD CONSTRAINT "User_language_check" CHECK ("language" ~ '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$');

COMMIT;
