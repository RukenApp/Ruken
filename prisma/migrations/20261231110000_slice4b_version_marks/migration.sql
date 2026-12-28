-- What an 18+ version was let in for beside its age, so going back to it can't put more in front of players than its page says.
-- The older Worker writes none of these rows. A row from before this says nothing, and an 18+ one then needs a check first.
-- tests/scripts/rollback/slice4b_versions.sql drops the table, and this column with it.
SET lock_timeout = '5s';

-- AlterTable
ALTER TABLE "GameVersionLive" ADD COLUMN     "contentMarks" "ContentMark"[] DEFAULT ARRAY[]::"ContentMark"[];
