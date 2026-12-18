-- t1218: guruh to'lov turi. Mavjud guruhlar ROLLING (hozirgi xatti-harakat) bo'lib qoladi
CREATE TYPE "GroupBillingMode" AS ENUM ('ROLLING', 'CALENDAR', 'TERM');
ALTER TABLE "Group" ADD COLUMN "billingMode" "GroupBillingMode" NOT NULL DEFAULT 'ROLLING',
ADD COLUMN "billingDay" INTEGER,
ADD COLUMN "termEndsAt" DATE;
