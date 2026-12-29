# ADR-0005: Mock natijasi va Rasch

- Sana: 2026-11-20 · Holat: qabul qilindi (qiyalik haqiqiy milliy natijalar bilan tekshiriladi, Q-09)

## Kontekst

Milliy sertifikat natijasi Rasch modelida, 75 ballik T-shkalada beriladi; shkalani yuz minglab qatnashchi ushlab turadi. Bitta ustozning guruhi kichik: o'z guruhi bo'yicha `T = 50 + 10Z` har safar o'rtachani 50 ga tortadi va guruh kuchaysa ham o'sish ko'rinmaydi (ona tili loyihasida 88 kishilik mockda ham o'rtacha aynan 50 chiqqan).

## Qaror

- Mock yopilganda (`MockScheduler`, har daqiqa) vaqti o'tgan urinishlar saqlangan javoblar bilan topshiriladi, keyin shkala balli `MockAttempt.scaled` ga yoziladi va o'quvchiga bot xabari boradi.
- **Topshirganlar 30 dan kam** (`RASCH_MIN_SAMPLE`): kalibrlanmaydi, hamma savol teng og'irlikda, natijada "dastlabki" (BR-M05). 75 dan boshqa shkalali shablonda avvalgidek xom ball / eng yuqori xom ball × shkala.
- **Yumshatish** (T-413, Ona tilidagi `milliyTestT`): ball = max(og'irlikli, teng og'irlikli). Oson savollarni yechgan o'quvchi kalibrlashdan keyin balini yo'qotmaydi. Ona tili bilan bir xilligi `packages/math/src/rasch.etalon.json` namunalarida tekshiriladi.
- **30 va undan ko'p**: `packages/math/rasch.ts`. JMLE bilan savol qiyinliklari (`MockQuestion.raschB`); ball esa mutlaq: qiyinlikdan og'irlik `exp(0.25 · clamp(z(b), ±2))`, `T = 50 + 14 · logit((Σ javob·og'irlik + 0.5) / (Σ og'irlik + 1))`, 0..75, boshqa shkalaga mutanosib. Guruh faqat savol qiyinligini aytadi, ball guruh o'rtachasiga bog'liq emas.
- **Matematika tuzilishi** (UzBMB spetsifikatsiyasi): 32 bitta javob, 3 moslashtirish, 10 ochiq (a, b), 150 daqiqa. a va b alohida katak; "Milliy sertifikat" taklifi shunday. Qiyalik 14: matematikada 11 ga yaqinroq bo'lishi mumkin, lekin asos bitta imtihon, haqiqiy natijasiz o'zgartirilmaydi.
- **Formula versiyasi** (`MockTest.formula`, `OfflineTest.formula`): 1 eski, 2 yangi. Yopilgan mock va saqlangan offline test 1 da qoladi.
- Qiyalik 14 ona tili va utest natijalarida tanlangan (teng savollarda C ≈ 43%, A+ ≈ 81%). Haqiqiy milliy natijalar yig'ilsa tekshiriladi.
- Kalibrlash Rasch'da savol to'g'ri/xato (0/1) bo'yicha; xom ball esa shablondagi bo'lim ballari bilan alohida ko'rsatiladi.

## Oqibatlar

- Natija oyna yopilgandan keyin bir marta hisoblanadi; ochilgandan to yopilish tick'igacha (≤ 1 daqiqa) ko'rinish dastlabki balldan olinadi (yakuniy ball undan past bo'lmaydi).
- Rasch kod, ma'lumot va testlari bitta joyda (`packages/math`), API faqat matritsa beradi (`mock-scoring.ts`).
