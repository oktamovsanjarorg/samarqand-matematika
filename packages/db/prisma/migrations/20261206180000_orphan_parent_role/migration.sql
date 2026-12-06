-- T-302: ulanishi qolmagan (ajratilgan yoki rad etilgan) ota-ona hisoblari oddiy hisobga qaytadi
UPDATE "User" u
SET "role" = 'STUDENT'
WHERE u."role" = 'PARENT'
  AND NOT EXISTS (
    SELECT 1 FROM "ParentLink" l WHERE l."parentId" = u."id" AND l."status" <> 'REJECTED'
  );
