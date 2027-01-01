/** So'rov kaliti: 32 ta hex belgi (randomUUID eski telefonlardagi WebView'da yo'q) */
export const newRequestId = () =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
