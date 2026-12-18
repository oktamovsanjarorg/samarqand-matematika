# Dizayn tizimi

> Manba: [mockups/ds.css](mockups/ds.css). R-01 da `packages/ui-tokens` va yangi `packages/ui` ga o'tadi.

## G'oya

Logoda Registon peshtoqi uchburchaklardan terilgan. Shu uchburchak ilovaning belgisiga aylanadi: **panjara**. Har uchburchak bitta dars yoki bitta savol. Ustoz, o'quvchi va ota-ona bir xil belgini bir xil o'qiydi.

| Belgi                   | Davomat       | Test    |
| ----------------------- | ------------- | ------- |
| To'la ko'k              | keldi         | to'g'ri |
| Yarim to'la, jigarrang  | kechikdi      | —       |
| Ichi bo'sh, qizil ramka | kelmadi       | xato    |
| Och kulrang             | belgilanmagan | bo'sh   |

Holat rangdan tashqari shakl bilan ham farqlanadi (rang ajratmaydigan odam uchun). Panjara yonida doim so'z bilan xulosa turadi. Qolgan hamma narsa sokin: bezak gradient, soya va emoji yo'q.

## Rang

Hozirgi tokenlar o'zgarmaydi (T-392: doim yorug', fon `#E6F0FA`). Bitta yangi token: `--c-tile` `#0E7480` (feruza), faqat yutuqlarda; oq fonda kontrasti 4,5 dan yuqori. To'q ko'k blok har sahifada ko'pi bilan bitta: eng muhim javob yoki amal.

## Shrift

**Commissioner** (OFL), bitta oila. Sababi: oʻ va gʻ dagi `ʻ` (U+02BB) shu faylda bor, Manrope'da yo'q; tor va uzun o'zbekcha so'zlar 360px ga sig'adi. Narxi: 36,7 KB, hozirgi 24,8 KB o'rniga (+12 KB, bir marta, keyin keshda).

| Vazifa        | O'lcham                  | Qalinlik |
| ------------- | ------------------------ | -------- |
| Katta son     | 33–52                    | 700      |
| Sahifa nomi   | 23                       | 700      |
| Blok nomi     | 16                       | 650      |
| Asosiy matn   | 15                       | 400–550  |
| Ikkinchi matn | 13,5                     | 400      |
| Eng kichik    | 12,5 (pastki menyu 11,5) | 600      |

## Joylashuv

- Telefonda oq bloklar chetdan chetga, orasi 10px: Telegram sozlamalariga o'xshaydi va matnga 32px ko'proq joy qoladi. Kompyuterda blok 14px yumaloq.
- Asosiy tugma pastda, barmoq yetadigan joyda. Qisqa amal pastdan chiqadigan oynada.
- Bosiladigan joy 44px, qator 56px.

## Komponentlar (`packages/ui`)

`Page`, `Block`, `List` va `Row`, `Hero`, `Panjara`, `Segment` (yagona tab), `Chips`, `Button`, `Field`, `Sheet`, `Tag`, `Avatar`, `BottomNav`, `EmptyState`, `ErrorState`, `Skeleton`, `MathText`, `ImageViewer`.

## Matn

- Tugma nima bo'lishini aytadi: "Saqlash va xabar yuborish", "357 kishiga yuborish".
- Belgi (Tag) faqat e'tibor kerak bo'lsa. Hammasi joyida bo'lsa, belgi yo'q.
- Bo'sh ekranda nima qachon chiqishi va hozir nima qilish mumkinligi yoziladi.
- "Obuna" o'rniga "Toʻlov", "Offline" o'rniga "Qogʻozda", "Mock" o'rniga "Sinov imtihoni".
