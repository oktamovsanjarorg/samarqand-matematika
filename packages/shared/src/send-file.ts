/**
 * T-309: admin "yuklab olish" tugmasi: fayl brauzerda yuklanadi va bot uni xodimning o'z chatiga ham
 * yuboradi (Telegram ichida yuklab olish ishlamaydi, chatdan esa istalgan joyga ulashiladi)
 */
export const SEND_FILE_TYPE = "application/octet-stream";
/** Excel jadval, PNG rasm, PDF (T-389) yoki Ustoz platformasi fayli (T-408, .json): haqiqiy fayllar ~10-500 KB */
export const SEND_FILE_MAX_BYTES = 10 * 1024 * 1024;
/** Fayl nomi: harf, raqam, bo'shliq, _ . -; oxiri .xlsx, .png, .pdf yoki .json */
export const SEND_FILE_NAME_RE = /^[\p{L}\p{N} _.-]{1,120}\.(xlsx|png|pdf|json)$/u;
