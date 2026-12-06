import { spawn } from "node:child_process";
import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";

const TIMEOUT_MS = 30_000;

/**
 * T-026: .docx → markdown (pandoc). Word formulalari (OMML) LaTeX ga aylanadi ($...$). Fayl stdin orqali
 * beriladi, diskka yozilmaydi; pandoc yo'q bo'lsa 503 (serverda Dockerfile o'rnatadi)
 */
export function docxToMarkdown(docx: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn("pandoc", ["-f", "docx", "-t", "markdown-smart", "--wrap=none"], { timeout: TIMEOUT_MS });
    const out: Buffer[] = [];
    p.stdout.on("data", (b: Buffer) => out.push(b));
    p.on("error", (e: NodeJS.ErrnoException) =>
      reject(
        e.code === "ENOENT"
          ? new ServiceUnavailableException("Word importi uchun serverda pandoc oʻrnatilmagan")
          : e,
      ),
    );
    p.on("close", (code) =>
      code === 0
        ? resolve(Buffer.concat(out).toString("utf8"))
        : reject(new BadRequestException("Word fayli oʻqilmadi: .docx ekanini tekshiring")),
    );
    p.stdin.on("error", () => undefined);
    p.stdin.end(docx);
  });
}
