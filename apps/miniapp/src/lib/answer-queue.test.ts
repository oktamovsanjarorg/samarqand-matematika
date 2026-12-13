import { describe, expect, it } from "vitest";
import { answerQueue } from "./answer-queue";

/** Qo'lda boshqariladigan server: har so'rov navbat bilan yakunlanadi */
function server() {
  const sent: string[] = [];
  let down = false;
  let active = 0;
  let parallel = 0;
  const send = async (q: number, value: string) => {
    parallel = Math.max(parallel, ++active);
    await Promise.resolve();
    active--;
    if (down) throw new Error("internet yo'q");
    sent.push(`${q}=${value}`);
  };
  return { send, sent, setDown: (v: boolean) => (down = v), parallel: () => parallel };
}

describe("tez test javoblari navbati (T-338, BR-QT02)", () => {
  it("BR-QT02: so'rovlar ketma-ket ketadi, savolning oxirgi javobi yuboriladi", async () => {
    const s = server();
    const q = answerQueue(s.send);
    q.push(1, "a");
    q.push(2, "b");
    q.push(2, "c");
    await q.flush();
    expect(s.parallel()).toBe(1);
    expect(s.sent).toEqual(["1=a", "2=c"]);
    expect(q.size()).toBe(0);
  });

  it("BR-QT02: yetmagan javob saqlanib qoladi, flush xato beradi, keyin qayta yuboriladi", async () => {
    const s = server();
    const q = answerQueue(s.send);
    s.setDown(true);
    q.push(1, "a");
    await expect(q.flush()).rejects.toThrow("Javoblar saqlanmadi");
    expect(q.size()).toBe(1);
    s.setDown(false);
    await q.flush();
    expect(s.sent).toEqual(["1=a"]);
  });

  it("BR-QT02: urinish yopilgan bo'lsa (409) xabar beriladi, javob qayta yuborilmaydi", async () => {
    let closed = 0;
    const send = () => Promise.reject(Object.assign(new Error("topshirilgan"), { status: 409 }));
    const q = answerQueue(send, undefined, () => closed++);
    q.push(1, "a");
    await q.flush();
    expect(closed).toBe(1);
    expect(q.size()).toBe(0);
  });
});
