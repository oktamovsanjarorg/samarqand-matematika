#!/usr/bin/env bash
# T-218: yangilanish (deploy) natijasi dasturchiga Telegram'da (ALERT_TELEGRAM_IDS, T-190 bilan bir xil).
# Chaqirish: scripts/deploy.sh dan. deploy-notify.sh ok|fail <eski> <yangi> <soniya> [bosqich]
# Hech qachon deploy'ni yiqitmaydi: kalitlar bo'lmasa yoki Telegram javob bermasa jim o'tadi.
# Token buyruq qatoriga (ps) ham, logga ham chiqmaydi: curl'ga stdin orqali beriladi.
# DEPLOY_NOTIFY_DRY=1: yubormaydi, xabarni ekranga chiqaradi (lokal tekshiruv uchun).
set -uo pipefail
export LC_ALL=C.UTF-8 # ${line:0:150} harf bo'yicha kessin, baytni emas

status="${1:-}" before="${2:-}" after="${3:-}" secs="${4:-0}" stage="${5:-}"
APP_DIR="${APP_DIR:-/home/ubuntu/samarqand}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
MAX_LINES=20

# .env dan bitta qiymat; atrofidagi qo'shtirnoq olib tashlanadi
env_value() {
  local v
  v="$(grep -m1 -E "^$1=" "$ENV_FILE" 2>/dev/null | cut -d= -f2-)"
  v="${v%\"}" v="${v#\"}" v="${v%\'}" v="${v#\'}"
  printf '%s' "$v"
}

esc() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }

duration() { printf '%d daq %d s' $(($1 / 60)) $(($1 % 60)); }

# Shu yangilanishga kirgan commit sarlavhalari: eng ko'pi MAX_LINES ta, har biri 150 belgigacha
changes() {
  [[ -n "$before" && -n "$after" && "$before" != "$after" ]] || return 0
  local n=0 line
  while IFS= read -r line; do
    n=$((n + 1))
    ((n <= MAX_LINES)) && printf '• %s\n' "$(printf '%s' "${line:0:150}" | esc)"
  done < <(git -C "$APP_DIR" log --no-merges --reverse --format='%s' "$before..$after" 2>/dev/null)
  ((n > MAX_LINES)) && printf '… yana %d ta\n' $((n - MAX_LINES))
  return 0
}

message() {
  local range="<code>${before:-?}</code> → <code>${after:-?}</code>"
  if [[ "$status" == ok ]]; then
    printf '✅ <b>Ilova yangilandi</b> (%s, %s)\n' "$range" "$(duration "$secs")"
    changes
  else
    printf '❌ <b>Yangilanish yiqildi</b> (%s, %s)\n' "$range" "$(duration "$secs")"
    printf 'Bosqich: %s\n' "$(printf '%s' "${stage:-aniqlanmadi}" | esc)"
    printf 'Log: GitHub Actions → Deploy yoki serverda <code>docker compose logs --tail 100 api</code>\n'
  fi
}

[[ "$status" == ok || "$status" == fail ]] || { echo "deploy-notify: ok yoki fail kerak" >&2; exit 0; }
# Yangi narsa yo'q (navbatda turgan deploy oldingisi olgan commit'ga keldi): xabar shart emas
[[ "$status" == ok && "$before" == "$after" ]] && exit 0

# 20 qator × 150 belgi: Telegram'ning 4096 belgi chegarasidan kam
text="$(message)"
if [[ "${DEPLOY_NOTIFY_DRY:-}" == 1 ]]; then
  printf '%s\n' "$text"
  exit 0
fi

token="$(env_value BOT_TOKEN)"
ids="$(env_value ALERT_TELEGRAM_IDS)"
[[ -n "$token" && -n "$ids" ]] || { echo "Telegram xabari: BOT_TOKEN yoki ALERT_TELEGRAM_IDS yo'q"; exit 0; }

IFS=',' read -ra list <<<"$ids"
for id in "${list[@]}"; do
  id="${id//[[:space:]]/}"
  [[ "$id" =~ ^[0-9]+$ ]] || continue
  code="$(printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$token" |
    curl -sS -K - -o /dev/null -w '%{http_code}' --max-time 10 \
      --data-urlencode "chat_id=$id" --data-urlencode "parse_mode=HTML" \
      --data-urlencode "disable_web_page_preview=true" --data-urlencode "text=$text" 2>/dev/null)"
  [[ "$code" == 200 ]] && echo "Telegram xabari yuborildi" || echo "Telegram xabari ketmadi (${code:-xato})"
done
exit 0
