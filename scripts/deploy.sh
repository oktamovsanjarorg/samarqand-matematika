#!/usr/bin/env bash
# Serverda ishlaydi: main'dagi oxirgi commitni oladi, image'larni quradi va qayta ishga tushiradi.
# Chaqirish: noutbukdan `scripts/deploy-remote.sh` yoki CI (deploy kaliti faqat shu skriptni ishga tushira oladi).
# T-423: API sog'lom bo'lmasa avvalgi versiya o'zi qaytadi. Ma'lum versiyaga: scripts/deploy.sh <main'dagi SHA>.
# Qoida: serverda kod qo'lda tahrirlanmaydi, faqat shu skript orqali yangilanadi.
set -Eeuo pipefail

# Checkout skriptning o'zini ham almashtiradi, bash esa uni bo'lib o'qiydi: nusxadan ishlaymiz
if [[ -z "${DEPLOY_COPY:-}" ]]; then
  copy="$(mktemp /tmp/samarqand-deploy.XXXXXX)"
  cp "$0" "$copy"
  DEPLOY_COPY="$copy" exec bash "$copy" "$@"
fi

APP_DIR="${APP_DIR:-/home/ubuntu/samarqand}"
TARGET="${1:-origin/main}"
NO_MIGRATE="$DEPLOY_COPY.yml"
cd "$APP_DIR"

# T-218: natija dasturchiga Telegram'da (ALERT_TELEGRAM_IDS). Xabar ketmasa ham deploy natijasi o'zgarmaydi.
before="" after="" stage="navbat"
notify() { APP_DIR="$APP_DIR" scripts/deploy-notify.sh "$1" "$before" "$after" "$SECONDS" "$stage" || true; }
on_exit() {
  local rc=$?
  rm -f "$DEPLOY_COPY" "$NO_MIGRATE"
  ((rc == 0)) || notify fail
  exit "$rc"
}
trap on_exit EXIT

if [[ "$TARGET" != origin/main && ! "$TARGET" =~ ^[0-9a-f]{7,40}$ ]]; then
  stage="noto'g'ri commit"
  echo "Noto'g'ri commit: $TARGET"
  exit 2
fi

exec 9>"${DEPLOY_LOCK:-/tmp/samarqand-deploy.lock}"
# T-160: ketma-ket merge'larda oldingi deploy tugashini kutadi (12 daqiqagacha), keyin main'ning eng oxirgisini oladi.
# CI'da bekor qilingan run serverdagi deploy'ni to'xtatmaydi: kutmasa keyingisi yiqilardi.
if ! flock -n 9; then
  echo "Oldingi deploy tugashini kutyapman..."
  flock -w 720 9 || { echo "Boshqa deploy 12 daqiqadan beri ishlayapti"; exit 1; }
fi

# Image'larni CI quradi (GHCR, teg = commit): build serverni band qilmaydi.
# Topilmasa (CI ulgurmagan, GHCR yopiq yoki javob bermadi) avvalgidek shu yerda quriladi.
REGISTRY="${REGISTRY:-ghcr.io/oktamovsanjarorg}"
images() {
  local sha t
  sha="$(git rev-parse HEAD)"
  for t in app web; do
    if ! timeout 300 docker pull --quiet "$REGISTRY/samarqand-$t:$sha" >/dev/null 2>&1; then
      echo "Tayyor image yo'q (samarqand-$t:${sha:0:7}), serverda quriladi"
      docker compose build --pull
      return
    fi
  done
  for t in app web; do
    docker tag "$REGISTRY/samarqand-$t:$sha" "samarqand-$t:latest" || return
    # Faqat GHCR tegi olinadi: eski versiya keyin "docker image prune" bilan tozalansin
    docker image rm "$REGISTRY/samarqand-$t:$sha" >/dev/null || true
  done
  echo "CI qurgan image'lar olindi (${sha:0:7})"
}

# Ishlab turgan versiya saqlanadi: qaytarish registry'ga ham, build'ga ham bog'liq bo'lmasin
keep_images() {
  local t
  for t in app web; do
    docker tag "samarqand-$t:latest" "samarqand-$t:prev" || { echo "Avvalgi image yo'q: samarqand-$t"; return 1; }
  done
}

# Eski versiyada migratsiya ishlatilmaydi: o'ziniki bazada bor, yangisi yiqilgan bo'lsa "migrate deploy" eskisini
# ham to'xtatardi (P3009). Qo'shilgan jadval va ustunlar eski kodga xalaqit bermaydi.
skip_migrations() {
  local files="${COMPOSE_FILE:-}"
  [[ -n "$files" ]] || files="$(grep -m1 '^COMPOSE_FILE=' .env 2>/dev/null | cut -d= -f2- | tr -d "\"'")" || true
  printf 'services:\n  api:\n    command: node apps/api/dist/main.js\n' >"$NO_MIGRATE"
  export COMPOSE_FILE="${files:-docker-compose.yml}:$NO_MIGRATE"
}

up() { docker compose up -d --no-build --remove-orphans; }

api() { docker inspect -f "$1" samarqand-api 2>/dev/null || echo none; }

# 2 daqiqagacha; migratsiya ketayotgan bo'lsa 10 daqiqagacha (o'rtasida uzilmasin). Qayta-qayta yiqilsa kutilmaydi.
healthy() {
  local i
  for i in $(seq 1 200); do
    [[ "$(api '{{.State.Health.Status}}')" == healthy ]] && return 0
    [[ "$(api '{{.RestartCount}}')" =~ ^([4-9]|[0-9]{2,})$ ]] && return 1
    ((i < 40)) || [[ "$(docker top samarqand-api 2>/dev/null)" == *"migrate deploy"* ]] || return 1
    sleep 3
  done
  return 1
}

# Bot API sog'lom bo'lishini kutadi, shuning uchun "up" xato bersa ham API'ning o'zi tekshiriladi, keyin bot yonadi
start() {
  up || echo "Konteynerlar hammasi yonmadi, API tekshirilmoqda"
  healthy && up
}

restore() {
  local t
  echo "!!! ${before} ga qaytarilmoqda"
  git checkout --quiet --force "$before" || return
  for t in app web; do docker tag "samarqand-$t:prev" "samarqand-$t:latest" || return; done
  skip_migrations
  start
}

SECONDS=0 # vaqt navbatdan keyin hisoblanadi
stage="git"
before="$(git rev-parse --short HEAD)"
git fetch --quiet origin main
if ! git merge-base --is-ancestor "$TARGET" origin/main; then
  echo "Bu commit main'da yo'q: $TARGET"
  exit 2
fi
older=""
if [[ "$(git rev-parse "$TARGET")" != "$(git rev-parse HEAD)" ]] && git merge-base --is-ancestor "$TARGET" HEAD; then older=1; fi
git checkout --quiet --force --detach "$TARGET"
after="$(git rev-parse --short HEAD)"
echo "== $(date -Is) deploy $before -> $after"

stage="image"
saved=""
if keep_images; then saved=1; fi
if ! images; then
  # Eski konteynerlar ishlab turibdi: fayllar va teglar ham eskisiga qaytadi
  git checkout --quiet --force "$before"
  if [[ -n "$saved" ]]; then for t in app web; do docker tag "samarqand-$t:prev" "samarqand-$t:latest"; done; fi
  echo "!!! Image olinmadi, $before ishlab turibdi"
  exit 1
fi
if [[ -n "$older" ]]; then skip_migrations; fi

# API sog'lom bo'lguncha kutamiz (migratsiyalar shu yerda qo'llanadi)
stage="API sog'lom bo'lmadi (migratsiya yoki ishga tushish)"
if start; then
  echo "API sog'lom ($after)"
  docker compose ps --format 'table {{.Service}}\t{{.Status}}'
  docker image prune -f >/dev/null || true
  # Build keshi har deploy'da o'sadi (bir kunda 23 GB bo'lgan): 4 GB dan ortig'i tozalanadi.
  # Yangi buildx'da --reserved-space, eskisida --keep-storage
  docker builder prune -af --reserved-space 4gb >/dev/null 2>&1 \
    || docker builder prune -af --keep-storage 4gb >/dev/null 2>&1 || true
  notify ok
  exit 0
fi

echo "!!! API sog'lom bo'lmadi"
docker compose logs --tail 50 api || true
if [[ -n "$saved" ]] && restore; then
  stage="API sog'lom bo'lmadi, avvalgi versiya ($before) qaytarildi va ishlayapti"
else
  stage="API sog'lom bo'lmadi, avvalgi versiya ham qaytmadi: qo'lda tekshiring"
fi
echo "$stage"
exit 1
