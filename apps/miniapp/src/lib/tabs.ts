/** Ichki sahifa qaysi pastki tabga tegishli (R-03) */
const STUDENT: Record<string, string> = {
  practice: "/practice",
  lessons: "/practice",
  topics: "/practice",
  weekly: "/practice",
  mocks: "/practice",
  quick: "/practice",
  results: "/results",
  attempts: "/results",
  mistakes: "/results",
  offline: "/results",
  tutor: "/tutor",
  profile: "/profile",
  billing: "/profile",
  messages: "/profile",
};
const PARENT: Record<string, string> = { messages: "/messages", profile: "/profile" };

export function activeTab(pathname: string, isParent: boolean): string {
  const first = pathname.split("/")[1] ?? "";
  return (isParent ? PARENT : STUDENT)[first] ?? "/";
}
