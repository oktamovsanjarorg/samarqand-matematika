import { useParams } from "react-router-dom";
import { StudentBilling } from "../components/billing/StudentBilling";
import { ParentBilling } from "../components/parent/ParentBilling";

/** O'quvchining to'lovi yoki ota-onaning farzand uchun to'lovi (T-121) */
export function BillingPage() {
  const { studentId } = useParams();
  return studentId ? <ParentBilling studentId={studentId} /> : <StudentBilling />;
}
