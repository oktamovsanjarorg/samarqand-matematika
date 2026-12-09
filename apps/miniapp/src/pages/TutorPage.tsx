import { TutorChat } from "../components/tutor/TutorChat";

/** Erkin savol: mavzu bo'yicha tushuntirish (PLAN §7); T-345 dan pastki menyuda tab */
export function TutorPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">AI yordamchi</h1>
      <section className="card">
        <TutorChat input={{ mode: "FREE" }} />
      </section>
    </div>
  );
}
