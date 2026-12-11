export { compressImage } from "@samarqand/shared";

/** Rasmni yuborish: tana — rasm baytlari */
export const imageInit = (method: string, body: Blob): RequestInit => ({
  method,
  body,
  headers: { "Content-Type": body.type || "image/jpeg" },
});
