-- T-372: yagona farzandi o'chirilgan ota-ona hisoblari oddiy hisobga qaytadi (T-302 dan keyin yig'ilganlari)
UPDATE "User" u
SET "role" = 'STUDENT'
WHERE u."role" = 'PARENT'
  AND NOT EXISTS (
    SELECT 1 FROM "ParentLink" l WHERE l."parentId" = u."id" AND l."status" <> 'REJECTED'
  );
