import type { TrashEntity } from "@samarqand/shared";
import type { Tx } from "./trash-guard";
import { restoreGroup } from "./trash-group";
import { restoreRejoined } from "./trash-rejoined";
import { restoreOfflineTest, restoreParentLink } from "./trash-people";
import {
  restoreAttendance,
  restoreBroadcastPlan,
  restoreDraftPhoto,
  restorePayment,
  restoreRevoke,
  restoreSalary,
  restoreSolutionPhoto,
} from "./trash-records";
import { restoreMockTest, restoreQuickPage, restoreQuickTest, restoreWeeklyTest } from "./trash-tests";

/** Bitta qator bo'lib tiklanadigan kontent */
export type ContentEntity = "Course" | "Topic" | "Lesson" | "Question";
type Snapshot = Exclude<TrashEntity, ContentEntity>;

export const isContent = (e: TrashEntity): e is ContentEntity =>
  e === "Course" || e === "Topic" || e === "Lesson" || e === "Question";

/** Har tur o'z nusxasini tiklaydi; yangi tur qo'shilsa shu yerda yozilmasa typecheck o'tmaydi */
export const RESTORERS: Record<Snapshot, (tx: Tx, data: never) => Promise<void>> = {
  OfflineTest: restoreOfflineTest,
  ParentLink: restoreParentLink,
  Group: restoreGroup,
  Student: restoreRejoined,
  QuickTest: restoreQuickTest,
  QuickPage: restoreQuickPage,
  WeeklyTest: restoreWeeklyTest,
  MockTest: restoreMockTest,
  SolutionPhoto: restoreSolutionPhoto,
  DraftPhoto: restoreDraftPhoto,
  Attendance: restoreAttendance,
  Payment: restorePayment,
  Subscription: restoreRevoke,
  Salary: restoreSalary,
  BroadcastPlan: restoreBroadcastPlan,
};
