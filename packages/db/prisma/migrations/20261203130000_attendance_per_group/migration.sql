-- DropIndex
DROP INDEX "Attendance_userId_date_key";

-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "groupJoinedAt" TIMESTAMPTZ;

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_userId_groupId_date_key" ON "Attendance"("userId", "groupId", "date");


-- T-245: guruhga qo'shilgan vaqtni baza o'zi yozadi (qaysi kod o'zgartirsa ham: guruh sahifasi, qabul,
-- qo'lda kiritish, birlashtirish). Guruhdan chiqsa null. Eski yozuvlar null qoladi (har kuni ko'rinadi).
CREATE FUNCTION student_group_joined() RETURNS trigger AS $$
BEGIN
  IF NEW."groupId" IS NULL THEN
    NEW."groupJoinedAt" := NULL;
  ELSIF TG_OP = 'INSERT' OR NEW."groupId" IS DISTINCT FROM OLD."groupId" THEN
    NEW."groupJoinedAt" := now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER student_group_joined
BEFORE INSERT OR UPDATE OF "groupId" ON "StudentProfile"
FOR EACH ROW EXECUTE FUNCTION student_group_joined();
