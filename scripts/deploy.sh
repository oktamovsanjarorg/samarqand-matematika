#!/usr/bin/env bash
# Serverda ishlaydi: main'dagi oxirgi commitni oladi, image'larni quradi va qayta ishga tushiradi.
# Chaqirish: noutbukdan `scripts/deploy-remote.sh` yoki CI (deploy kaliti faqat shu skriptni ishga tushira oladi).
# Qoida: serverda kod qo'lda tahrirlanmaydi, faqat shu skript orqali yangilanadi.
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/home/ubuntu/samarqand}"
cd "$APP_DIR"

# T-218: natija dasturchiga Telegram'da (ALERT_TELEGRAM_IDS). Xabar ketmasa ham deploy natijasi o'zgarmaydi.
before="" after="" stage="navbat"
notify() { APP_DIR="$APP_DIR" scripts/deploy-notify.sh "$1" "$before" "$after" "$SECONDS" "$stage" || true; }
on_exit() {
  local rc=$?
  ((rc == 0)) || notify fail
  exit "$rc"
}
trap on_exit EXIT

exec 9>/tmp/samarqand-deploy.lock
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

SECONDS=0 # vaqt navbatdan keyin hisoblanadi
stage="git"
before="$(git rev-parse --short HEAD)"
git fetch --quiet origin main
git checkout --quiet --force origin/main
after="$(git rev-parse --short HEAD)"
echo "== $(date -Is) deploy $before -> $after"

stage="image"
images
stage="ishga tushirish"
docker compose up -d --remove-orphans
docker image prune -f >/dev/null
# Build keshi har deploy'da o'sadi (bir kunda 23 GB bo'lgan): 4 GB dan ortig'i tozalanadi.
# Yangi buildx'da --reserved-space, eskisida --keep-storage
docker builder prune -af --reserved-space 4gb >/dev/null 2>&1 \
  || docker builder prune -af --keep-storage 4gb >/dev/null 2>&1 || true

# API sog'lom bo'lguncha kutamiz (migratsiyalar shu yerda qo'llanadi)
stage="API sog'lom bo'lmadi (migratsiya yoki ishga tushish)"
for _ in $(seq 1 40); do
  status="$(docker inspect -f '{{.State.Health.Status}}' samarqand-api 2>/dev/null || echo none)"
  if [[ "$status" == "healthy" ]]; then
    echo "API sog'lom ($after)"
    docker compose ps --format 'table {{.Service}}\t{{.Status}}'
    notify ok
    exit 0
  fi
  sleep 3
done
echo "!!! API sog'lom bo'lmadi"; docker compose logs --tail 50 api; exit 1
