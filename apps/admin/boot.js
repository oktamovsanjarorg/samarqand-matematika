// T-370: panelning birinchi skripti: birinchi chizilishdan oldin ishlaydi. index.html ichiga YOZILMAYDI: prod'da CSP
// (deploy/Caddyfile, script-src 'self') ichki skriptni to'sadi. Uni splash plagini alohida fayl qilib ulaydi.
(function () {
  var h = new URLSearchParams(location.hash.slice(1));
  var root = document.documentElement;

  function tell(type, data) {
    if (window.TelegramWebviewProxy) window.TelegramWebviewProxy.postEvent(type, JSON.stringify(data));
    else if (window.parent !== window)
      window.parent.postMessage(
        JSON.stringify({ eventType: type, eventData: data }),
        "https://web.telegram.org",
      );
  }

  /** Telegram oynasi: to'liq balandlik, pastga surganda yig'ilmaydi, tepasi va foni panelning och ko'k fonida */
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
    // T-392: Telegram mavzusidan hech narsa olinmaydi, tungi rejim yo'q (tokens.css): avval saqlangani o'chiriladi
    localStorage.removeItem("admin.surface");
    localStorage.removeItem("admin.scheme");
    // T-367: Mini App logotipni chiza boshlagan bo'lsa, shu joydan davom etadi
    var gone = Date.now() - Number(h.get("at"));
    if (gone > 0 && gone < 60000) root.style.setProperty("--splash-skip", -gone + "ms");
    if (h.get("tgWebAppData")) setupWindow();
  } catch {
    // xotira yopiq: odatdagi yo'l
  }
})();
