# 06: Infratuzilma

## Production server (2026-12-09 dan)

| Parametr    | Qiymat                                                                                                                      |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| Provayder   | Contabo Cloud VPS 6 `apps1`, Germaniya. 6 vCPU (x86_64), 12 GB RAM, 193 GB. Bir nechta loyihaga umumiy                      |
| IP          | `77.216.231.250`                                                                                                            |
| Kirish      | `ssh apps1` (operator), keyin `sudo -iu ubuntu`. CI: `ubuntu` foydalanuvchisi, kalit faqat `scripts/deploy.sh` ni chaqiradi |
| Papka       | `/home/ubuntu/samarqand`, zaxiralar `/home/ubuntu/samarqand-backups` (AWS'dagi bilan bir xil)                               |
| 80/443      | Umumiy edge (repo `apps1-edge`, nginx): domen bo'yicha shu loyihaning Caddy'siga (`samarqand-caddy`) uzatadi. HTTP/3 yo'q   |
| Compose     | `.env` da `COMPOSE_FILE=docker-compose.yml:docker-compose.vps.yml`                                                          |
| Vaqt zonasi | `Asia/Tashkent`                                                                                                             |
| Monitoring  | `monitoring.uzbek-talim.uz` (repo `apps1-monitor`)                                                                          |
| S3 zaxira   | IAM user `samarqand-contabo-backup` (o'chirish huquqi yo'q), kalit `~/.aws/samarqand.env`                                   |

Yangi domen qo'shilsa, `apps1-edge` dagi `nginx.conf` ning ikkala `map` iga ham yoziladi.
Avvalgi server: AWS `samarqand-prod` (`13.62.27.178`, eu-north-1).

## Telegram

- Bot: `@samarqandmatematikabot`. Token faqat `.env` va serverdagi `.env` da turadi, repoga tushmaydi.
- Ommaviy xabarlar (haftalik ochilishi, e'lon, hisobotlar) sekundiga 25 tadan yuboriladi (Telegram chegarasi ~30/s). 429 kelsa `retry_after` kutilib, 2 martagacha qayta yuboriladi (T-115). 500 o'quvchiga xabar taxminan 20 soniya oladi.

## Deploy (T-011)

- Manzil: `https://app.samarqandmatematika.uz` (Mini App, `/api`, `/admin`). DNS Eskiz'da (ns1/ns2.eskiz.uz); `app`, `admin` va asosiy domen A yozuvi 77.216.231.250 ga, `www` CNAME. Pochta (`mail`, MX) Eskiz hostingida qoladi.
- Serverdagi `.env`: `DOMAIN=app.samarqandmatematika.uz`, `ADMIN_HOST=admin.samarqandmatematika.uz` (→ `/admin/`), `REDIRECT_HOSTS` (eski `13-62-27-178.sslip.io` → `DOMAIN`), `LANDING_HOST=samarqandmatematika.uz` (T-173: sayt, `www` unga 301). Caddy har biriga Let's Encrypt sertifikatini o'zi oladi.
- Sayt (T-173): `apps/landing` build paytida React'dan statik HTML yasaydi (`index.html`, `sitemap.html`, `sitemap.xml`, `robots.txt`). Manzillar Caddy `templates` bilan qo'yiladi (`{{.Host}}`, `{{env `DOMAIN`}}`), bot havolasi `/api/public/landing` dan kichik skript bilan. Saytda yo'q yo'l (masalan `/admin`) ilovaga yo'naltiriladi. Sayt tuzilishi (R-12, `docs/redesign/mockups/sayt-01`): bitta qisqa sahifa: sarlavha "Matematika darsi. Natijasi ko'rinib turadi." va panjara (`packages/ui` `Panjara`, "Har uchburchak bitta dars") to'q ko'k blokda, "Ota-ona va o'quvchi nimani ko'radi" (3 qator) va savollar; shrift Commissioner (ilovalar bilan bir xil). Sayt o'quvchi va ota-ona uchun: xodim paneliga havola va sayt xaritasi tugmasi yo'q (T-174). Ilova hostida `robots.txt` hammasini yopadi: Google faqat saytni indekslaydi. Search Console'ga `https://samarqandmatematika.uz/sitemap.xml` beriladi.
- Qidiruv (T-178): Google'da faqat sayt (`LANDING_HOST`) chiqadi. `DOMAIN` (Mini App, admin, API) javoblarida `X-Robots-Tag: noindex, nofollow`. Uning `robots.txt` fayli sahifalarni yopmaydi: yopilgan sahifaning noindex buyrug'ini Google o'qiy olmaydi.
- API ham `MINIAPP_URL` ni oladi (compose `https://${DOMAIN}` dan): xabarlardagi "ilovada ochish" tugmasi uchun (T-093).
- Bot menyusidagi Mini App manzili (`MINIAPP_URL`) bot ishga tushganda `setChatMenuButton` bilan yangilanadi.
- Serverda: `~/samarqand` (git clone, read-only deploy key), sirlar `~/samarqand/.env` da (chmod 600, serverda yaratilgan).
- Nosozlik xabarlari (T-190): server `.env` dagi `ALERT_TELEGRAM_IDS` (dasturchining Telegram ID'si). Mini App va admin paneldagi kutilmagan xatolar (`POST /api/client-errors`), server 500 xatolari va ushlanmagan rad javoblari shu ID'ga bot orqali boradi. Bir xil xato soatiga bir marta, jami soatiga 30 tagacha. Bo'sh bo'lsa xatolar faqat API logida (`Klient xatosi`, `Xato`) qoladi. Ustozga texnik xabar bormaydi. Server nazorati (T-195): bot konteyneri har 2 daqiqada (`WATCH_INTERVAL_SEC`) tashqi `https://DOMAIN/api/health` (Caddy, TLS ham zanjirda) va disk bandligini tekshiradi. Ilova 3 marta ketma-ket javob bermasa yoki disk 85% dan oshsa shu ID'larga xabar boradi, tuzalganda yana bir marta. Xabar faqat holat o'zgarganda. Bot ham, server ham butunlay o'chsa bu nazorat ishlamaydi.
- Konteynerlar: `postgres`, `redis`, `api` (ishga tushishda `prisma migrate deploy`), `bot`, `web` (Caddy: Mini App `/`, admin `/admin/`, `/api` proxy).
- **Avtomatik:** `main` ga push → CI yashil → `deploy` job SSH orqali `scripts/deploy.sh` ni chaqiradi. CI kaliti serverda faqat shu skriptni ishga tushira oladi (`authorized_keys` dagi `command=`). Image'larni CI quradi (`images` job → `ghcr.io/oktamovsanjarorg/samarqand-app|web:<sha>`), skript ularni tortadi; topilmasa serverda o'zi quradi. GHCR paketlari public bo'lishi kerak (serverda registry kaliti yo'q). Skript eski image'larni o'chiradi va Docker build keshini 4 GB gacha qisqartiradi (aks holda disk to'ladi). Bir vaqtda bitta deploy ishlaydi (`flock`). Ketma-ket merge bo'lsa, keyingisi oldingisi tugashini 12 daqiqagacha kutadi, keyin `main`ning oxirgi holatini oladi (T-160). Har yangilanish natijasi `ALERT_TELEGRAM_IDS` ga bot orqali boradi (T-218, `scripts/deploy-notify.sh`): muvaffaqiyatda "Ilova yangilandi", eski → yangi commit, vaqti va kirgan o'zgarishlar (commit sarlavhalari, 20 tagacha); yiqilsa "Yangilanish yiqildi" va bosqichi (navbat, git, image, ishga tushirish, API sog'lom bo'lmadi). Yangi commit bo'lmasa (navbatdagi deploy oldingisi olgan commit'ga kelsa) xabar yo'q. Xabar ketmasa deploy natijasi o'zgarmaydi; token curl'ga stdin orqali beriladi, logga chiqmaydi. Ustozga bormaydi. `deploy.sh` o'zgarishi o'zidan keyingi deploy'da ishlaydi (ishlab turgan skript eski nusxa).
- Takroriy CI yo'q (T-149): `main` ga push'da `verified` job (`scripts/ci-verified.sh`) commit'ning fayl daraxtini merge qilingan PR'ning oxirgi commit'i bilan solishtiradi. Bir xil bo'lsa va shu commit uchun PR'da CI muvaffaqiyatli o'tgan bo'lsa, lint/test/e2e takrorlanmaydi, darhol deploy qilinadi (GitHub Actions daqiqalarining taxminan yarmi). Daraxt farq qilsa (rebase'siz merge), PR topilmasa yoki API xato bersa, to'liq tekshiruv ishlaydi. Qo'lda sinash: `REPO=owner/repo SHA=<commit> scripts/ci-verified.sh`.
- Qo'lda: `scripts/deploy-remote.sh` (noutbukdan).
- Qaytarish (T-423): API sog'lom bo'lmasa `deploy.sh` oldingi image (`samarqand-app:prev`, `samarqand-web:prev`) va fayllarga o'zi qaytadi, CI baribir qizil bo'ladi va dasturchiga xabar boradi. Eski versiya `prisma migrate deploy`siz yonadi: yiqilgan yangi migratsiya uni to'xtatmaydi, bazadagi migratsiya orqaga qaytmaydi. Shuning uchun ustun yoki jadval o'chiradigan migratsiya alohida, kod undan foydalanmay qo'ygandan keyingi deploy'da chiqadi. Migratsiya ketayotganda 10 daqiqagacha kutiladi. Ma'lum versiyaga: `scripts/deploy.sh <main'dagi SHA>`.
- Kesh (T-174): `/assets/*` dagi mavjud fayllar bir yilga (`immutable`), qolgan hamma narsa (`index.html`, sahifa manzillari) `no-cache`. Yo'q asset (deploydan keyin eski chunk nomi) `index.html` emas, keshsiz 404 oladi. Mini App `index.html` dagi kichik skript asosiy skript yuklanmasa sahifani bir marta qayta yuklaydi: Telegram eski versiyani xotiradan ochsa ham oq ekran qolmaydi.
- Qoida: serverda kod qo'lda tahrirlanmaydi.

## Loglar (T-106)

- Konteyner loglari (`docker logs samarqand-api`) har deploy'da yangi konteyner bilan boshlanadi.
- API so'rovlari logi Caddy'da: `/data/access.log` (`caddy_data` volume), JSON. Deploy'dan keyin ham saqlanadi: 10 MB × 5 fayl, 30 kun.
  - Faqat `/api/*` yoziladi, statik fayllar yozilmaydi.
  - `Authorization` va `Cookie` sarlavhalarini Caddy o'zi `REDACTED` qiladi. Shuning uchun API manzil yoki query'ga sir qo'yilmaydi.
  - Shaxsiy ma'lumot yozilmaydi: qidiruvdagi `?q=` (ism, telefon) `REDACTED`, IP oxirgi qismisiz (IPv4 /24). Xuddi shu filtr Caddy xato logida ham (global `log default`, `docker logs samarqand-web`). Yangi query parametrga shaxsiy ma'lumot qo'yilsa, filtrga ham qo'shiladi.
- API'dagi kutilmagan xato (T-141): mijozga oddiy 500, logga (`docker logs samarqand-api`) faqat xato nomi, kodi va stack qatorlari. Xabar matni yozilmaydi: Prisma validatsiya xatosida so'rov argumentlari (ism, telefon) bo'ladi. Bot ham shunday: Telegram xatosida faqat metod, kod va tavsif (yuborilgan xabar, `chat_id` yozilmaydi).
- Deploy paytida uzilish yo'q (T-152): API konteyneri qayta ishga tushguncha (prod'da ~5 s) Caddy `/api` so'rovini 30 soniyagacha ushlab turadi va har 0,5 s qayta ulanadi (`lb_try_duration`). Faqat ulanib bo'lmaganda qayta uriniladi, API'ga yetgan so'rov takrorlanmaydi. POST tanasi (chek rasmi ≤5 MB) qayta yuborish uchun 6 MiB gacha xotirada turadi (`request_buffers`). `web` konteynerining o'zi qayta ishga tushganda (~1 s) Mini App va admin tarmoq xatosini o'zbekcha ko'rsatadi, test javoblari o'zi qayta yuboriladi (T-150, T-151).
- Admin panel sarlavhalari (T-147): `Content-Security-Policy` (faqat o'z fayllari va `/api`, `frame-ancestors 'self' https://web.telegram.org`). Admin begona saytda iframe ichida ochilmaydi. Telegram Web va Telegram Desktop (Linux Wayland'da `https://web.telegram.org` qobig'i) Mini App'ni iframe'da ochadi, xodim u yerdan panelga o'tadi, shuning uchun shu origin ruxsat etilgan va `X-Frame-Options` yo'q (T-176) va begona skript yuklamaydi. `style-src 'unsafe-inline'` KaTeX'ning `style` atributlari uchun, `img-src blob:` token bilan olingan chek rasmlari uchun. Mini App'ga CSP qo'yilmagan: uni Telegram Web iframe ichida ochadi. Yangi tashqi manba (CDN, shrift) qo'shilsa, siyosat ham yangilanadi.
- 5xx javoblarni ko'rish: `docker exec samarqand-web grep '"status":5' /data/access.log | tail`.

## Zaxira

- To'xtatish (T-136): `api` va `bot` konteynerlarida `init: true`, API `exec node` bilan ishlaydi. `docker stop` (deploy) SIGTERM yuboradi: scheduler boshlangan tick'ni (xabarlar) tugatadi, HTTP server boshlangan so'rovlarni tugatadi, keyin Prisma uziladi. API uchun `stop_grace_period: 30s`. Oldin signal yetib bormasdi: har deployda 10 s kutib SIGKILL.
- `scripts/backup.sh`, cron har kuni 03:00 (Toshkent): `pg_dump` qilinadi va `pg_restore --list` bilan tekshiriladi.
- Tiklash sinovi (T-144): yakshanba kunlari `scripts/restore-check.sh` nusxani vaqtinchalik Postgres konteyneriga (tarmoqsiz, xotirada) to'liq tiklaydi. Tiklangan jadvallar nusxa mundarijasi bilan bir xil bo'lishi, migratsiyalar asl bazada ham bo'lishi va foydalanuvchilar bo'sh bo'lmasligi kerak. Mos kelmasa, ustozga "Zaxira nusxa olinmadi" xabari boradi. Qo'lda: `RESTORE_CHECK=always scripts/backup.sh`.
- Serverda 14 kunlik nusxa saqlanadi: `~/samarqand-backups`.
- S3 bucket: `samarqand-matematika-backups-902020936162` (eu-north-1, versioning, shifrlangan, public yopiq). Nomi server `.env` dagi `BACKUP_BUCKET` dan o'qiladi (T-179). Yozilmagan bo'lsa zaxira boshlanmaydi va ustozga xabar boradi. Server 2026-11-24 da 902020936162 akkauntiga ko'chgan. Eski akkauntdagi bucket nomi kodda qolib ketgani uchun 25-noyabr zaxirasi S3 ga yuklanmagan edi.
  - `db/daily/`: 90 kun saqlanadi.
  - `db/monthly/`: 2 yil saqlanadi, 30 kundan keyin Glacier IR'ga o'tkaziladi.
- IAM: `samarqand-contabo-backup` foydalanuvchisi `db/*` va `media/*` (cheklar) ga yozadi va o'qiydi. O'chirish huquqi yo'q, shuning uchun server buzilsa ham zaxirani o'chirib bo'lmaydi.
- Xato bo'lsa, ustozlarga bot orqali xabar boradi.
- Disk (T-148): `backup.sh` har kuni `/` diskini tekshiradi. 85% dan ko'p band bo'lsa (`DISK_WARN_PCT`), ustozga "Server diski N% to'ldi" xabari boradi. Joy tugasa Postgres yoza olmaydi va zaxira ham olinmaydi. Deploy eski image va build keshini o'zi tozalaydi.
- Eskirgan zaxira (T-145): muvaffaqiyatli zaxiradan keyin `backup.sh` AppSetting `backup:last` ning `updatedAt` qiymatini yangilaydi. 36 soatdan eskirsa (cron ishlamay qolgan bo'lsa, `backup.sh` xato xabarini ham yubora olmaydi), admin bosh sahifasida ogohlantirish chiqadi va ertalabki xulosaning birinchi qatoriga yoziladi. Yozuv umuman bo'lmasa (dev yoki birinchi zaxiragacha) ogohlantirish yo'q.
- Tiklash: `scripts/restore.sh <fayl | s3://...>` (tasdiq so'raydi).
