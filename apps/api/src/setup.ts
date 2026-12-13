import rateLimit from "@fastify/rate-limit";
import { HttpException, HttpStatus } from "@nestjs/common";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import {
  DOCX_TYPE,
  MAX_RECEIPT_BYTES,
  RECEIPT_TYPES,
  SEND_FILE_MAX_BYTES,
  SEND_FILE_TYPE,
  WORD_MAX_BYTES,
} from "@samarqand/shared";
import type { FastifyRequest } from "fastify";
import { AlertService } from "./notify/alert.service";
import { PrismaConflictFilter } from "./common/prisma-conflict.filter";
import { SafeErrorsFilter } from "./common/safe-errors.filter";

/** main.ts va testlar uchun umumiy sozlash */
export async function configureApp(
  app: NestFastifyApplication,
  opts: { rateLimit: false } | { authPerMinute: number; perMinute: number },
) {
  app.setGlobalPrefix("api");
  // Hammasini ushlovchi filtr birinchi (Nest qoidasi): aniq turdagi Prisma filtri undan oldin tanlanadi
  const alerts = app.get(AlertService);
  app.useGlobalFilters(
    new SafeErrorsFilter(app.getHttpAdapter(), (d) => alerts.serverError(d)),
    new PrismaConflictFilter(app.getHttpAdapter()),
  );
  // Chek rasmi tanasi xom bayt bo'lib keladi (multipart'siz): turi baytlardan ham tekshiriladi.
  // T-026: Word fayli ham xom bayt
  const http = app.getHttpAdapter().getInstance();
  const raw = (_req: unknown, body: Buffer, done: (e: null, b: Buffer) => void) => done(null, body);
  http.addContentTypeParser([...RECEIPT_TYPES], { parseAs: "buffer", bodyLimit: MAX_RECEIPT_BYTES }, raw);
  http.addContentTypeParser(DOCX_TYPE, { parseAs: "buffer", bodyLimit: WORD_MAX_BYTES }, raw);
  // T-309: admin yuklab olgan fayl (Excel yoki rasm) Telegram'ga
  http.addContentTypeParser(SEND_FILE_TYPE, { parseAs: "buffer", bodyLimit: SEND_FILE_MAX_BYTES }, raw);
  if ("rateLimit" in opts) return;
  // Bitta IP'dan daqiqasiga RATE_LIMIT_PER_MIN so'rov, kirish (auth) uchun RATE_LIMIT_AUTH_PER_MIN (maktab Wi-Fi'da butun sinf bitta IP'da).
  // Haqiqiy IP proxy'dan X-Real-IP orqali keladi.
  const { authPerMinute: auth, perMinute } = opts;
  const isAuth = (req: FastifyRequest) => req.url.startsWith("/api/auth/");
  await app.register(rateLimit as never, {
    timeWindow: "1 minute",
    max: (req: FastifyRequest) => (isAuth(req) ? auth : perMinute),
    // Kirishning hisobi alohida: oddiy so'rovlar kirish limitini yemaydi
    keyGenerator: (req: FastifyRequest) =>
      `${isAuth(req) ? "auth:" : ""}${String(req.headers["x-real-ip"] ?? req.ip)}`,
    allowList: (req: FastifyRequest) => req.url === "/api/health",
    // HttpException bo'lishi shart: oddiy obyektni xato filtri 500 deb beradi va dasturchiga xabar yuboradi
    errorResponseBuilder: () =>
      new HttpException(
        "Juda koʻp soʻrov. Bir daqiqadan keyin qayta urinib koʻring.",
        HttpStatus.TOO_MANY_REQUESTS,
      ),
  });
}
