// T-370: panelning birinchi skripti: birinchi chizilishdan oldin ishlaydi. index.html ichiga YOZILMAYDI: prod'da CSP
// (deploy/Caddyfile, script-src 'self') ichki skriptni to'sadi. Uni splash plagini alohida fayl qilib ulaydi.
(function () {
  var h = new URLSearchParams(location.hash.slice(1));
  var root = document.documentElement;
  var TRIPLE = /^\d{1,3} \d{1,3} \d{1,3}$/;

  function rgb(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return null;
    var n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }

  /** Telegram panelni to'g'ridan-to'g'ri ochgan: ranglar #tgWebAppThemeParams da. Hisob Telegram'niki bilan bir xil */
  function fromTelegram() {
    var theme = JSON.parse(h.get("tgWebAppThemeParams") || "{}");
    var bg = rgb(theme.bg_color);
    if (!bg) return null;
    var dark = Math.sqrt(0.299 * bg[0] * bg[0] + 0.587 * bg[1] * bg[1] + 0.114 * bg[2] * bg[2]) < 120;
    var surface = rgb(theme.secondary_bg_color);
    return { scheme: dark ? "dark" : "light", surface: surface ? surface.join(" ") : "" };
  }

  /** Mini App panelga o'tkazgan: #scheme=&bg= (apps/miniapp/src/lib/staff.ts) */
  function fromMiniApp() {
    var scheme = h.get("scheme");
    if (scheme !== "dark" && scheme !== "light") return null;
    return { scheme: scheme, surface: h.get("bg") || "" };
  }

  function tell(type, data) {
    if (window.TelegramWebviewProxy) window.TelegramWebviewProxy.postEvent(type, JSON.stringify(data));
    else if (window.parent !== window)
      window.parent.postMessage(
        JSON.stringify({ eventType: type, eventData: data }),
        "https://web.telegram.org",
      );
  }

  /** Telegram oynasi: to'liq balandlik, pastga surganda yig'ilmaydi, tepasi va foni panel bilan bir rangda */
  function setupWindow() {
    var hex =
      "#" +
      getComputedStyle(root)
        .getPropertyValue("--c-surface")
        .trim()
        .split(/\s+/)
        .map(function (n) {
          return ("0" + Number(n).toString(16)).slice(-2);
        })
        .join("");
    tell("web_app_set_background_color", { color: hex });
    tell("web_app_set_header_color", { color: hex });
    tell("web_app_ready", "");
    tell("web_app_expand", "");
    tell("web_app_setup_swipe_behavior", { allow_vertical_swipe: false });
  }

  try {
    // T-369: rejim shu qurilmada eslab qolinadi: sahifa yangilansa yoki bot havolasi bilan ochilsa ham o'sha
    var now = fromTelegram() || fromMiniApp();
    if (now) {
      localStorage.setItem("admin.scheme", now.scheme);
      localStorage.setItem("admin.surface", TRIPLE.test(now.surface) ? now.surface : "");
    }
    var scheme = localStorage.getItem("admin.scheme");
    var surface = localStorage.getItem("admin.surface") || "";
    if (scheme === "dark") root.dataset.scheme = "dark";
    if (scheme && TRIPLE.test(surface)) root.style.setProperty("--c-surface", surface);
    // T-367: Mini App logotipni chiza boshlagan bo'lsa, shu joydan davom etadi
    var gone = Date.now() - Number(h.get("at"));
    if (gone > 0 && gone < 60000) root.style.setProperty("--splash-skip", -gone + "ms");
    if (h.get("tgWebAppData")) setupWindow();
  } catch {
    // xotira yopiq yoki mavzu buzuq: yorug' rejim
  }
})();
