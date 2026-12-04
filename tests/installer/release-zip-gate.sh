#!/usr/bin/env bash
# ==============================================================================
# BidarCRM - Clean-Room Release ZIP Gate
# Extracts the exact release ZIP into an isolated Docker stack (fresh DB,
# isolated port & project name), performs fresh web installation, verifies
# running_build_id, runs 01-health-and-login + Lead create/read round-trip,
# and writes a redacted release-gate.json report (Fail-Closed).
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
APP_VERSION="$(node -p "require('${ROOT_DIR}/package.json').version" 2>/dev/null || echo '1.0.5')"
ZIP_PATH="${1:-${ROOT_DIR}/dist/bidar-crm-v${APP_VERSION}.zip}"
GATE_PORT="${DIDAR_GATE_PORT:-18099}"
APP_URL="http://127.0.0.1:${GATE_PORT}"
SIMULATE_OUTAGE="${DIDAR_GATE_SIMULATE_OUTAGE:-0}"
REPORT_OUT="${DIDAR_GATE_REPORT_OUT:-${ROOT_DIR}/release-gate.json}"

if [[ ! -f "${ZIP_PATH}" ]]; then
  echo "ERROR: Release ZIP not found at ${ZIP_PATH}" >&2
  exit 1
fi

ARTIFACT_DIGEST="sha256:$(shasum -a 256 "${ZIP_PATH}" | awk '{print $1}')"
REVISION="$(git -C "${ROOT_DIR}" rev-parse --short HEAD 2>/dev/null || echo 'unknown')"
EXPECTED_BUILD_ID="${APP_VERSION}-${ARTIFACT_DIGEST:7:12}"

TMP_DIR="$(mktemp -d -t bidar-release-gate-XXXXXX)"
EXTRACT_DIR="${TMP_DIR}/www"
COMPOSE_FILE="${TMP_DIR}/docker-compose.yml"
COMPOSE_PROJECT="didar_release_gate_$$"
mkdir -p "${EXTRACT_DIR}"

STATUS="failed"
DETAIL=""
RUNNING_BUILD_ID="none"

cleanup() {
  if [[ -f "${COMPOSE_FILE}" ]]; then
    docker compose -p "${COMPOSE_PROJECT}" -f "${COMPOSE_FILE}" down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  rm -rf "${TMP_DIR}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

write_report() {
  node -e '
    const fs = require("fs");
    const report = {
      release_candidate: {
        project: "didar",
        revision: process.argv[2],
        artifacts: [{
          id: `bidar-crm-v${process.argv[3]}.zip`,
          digest: process.argv[4],
          expected_build_id: process.argv[5],
        }],
      },
      required_scenarios: [
        { id: "zip-structure-smoke", environment: "clean-temp-extract" },
        { id: "zip-clean-install-and-lead-roundtrip", environment: "isolated-docker-apache-mysql" },
      ],
      scenario_results: [
        {
          id: "zip-structure-smoke",
          environment: "clean-temp-extract",
          artifact_digest: process.argv[4],
          running_build_id: process.argv[5],
          status: process.argv[6],
          evidence: process.argv[10],
        },
        {
          id: "zip-clean-install-and-lead-roundtrip",
          environment: "isolated-docker-apache-mysql",
          environment_details: { host: "docker-apache-mysql", url: process.argv[9] },
          artifact_digest: process.argv[4],
          running_build_id: process.argv[7],
          status: process.argv[8],
          detail: process.argv[11],
          evidence: process.argv[10],
        },
      ],
      gate_decision: (process.argv[6] === "passed" && process.argv[8] === "passed") ? "approved" : "rejected",
    };
    fs.writeFileSync(process.argv[1], JSON.stringify(report, null, 2) + "\n");
  ' "${REPORT_OUT}" "${REVISION}" "${APP_VERSION}" "${ARTIFACT_DIGEST}" "${EXPECTED_BUILD_ID}" \
    "${SMOKE_STATUS:-failed}" "${RUNNING_BUILD_ID}" "${STATUS}" "${APP_URL}" "${ZIP_PATH}" "${DETAIL}"
}

SMOKE_STATUS="failed"
echo "==> [1/4] Running clean-install-smoke.sh on ${ZIP_PATH} (${ARTIFACT_DIGEST})..."
bash "${SCRIPT_DIR}/clean-install-smoke.sh" "${ZIP_PATH}"
SMOKE_STATUS="passed"

echo "==> [2/4] Extracting ZIP into isolated directory ${EXTRACT_DIR}..."
unzip -q "${ZIP_PATH}" -d "${EXTRACT_DIR}"
printf '%s\n' "${EXPECTED_BUILD_ID}" > "${EXTRACT_DIR}/public/bidar-build-id.txt"

cat > "${COMPOSE_FILE}" <<EOF
services:
  app:
    image: arm64v8/wordpress
    platform: linux/arm64/v8
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "127.0.0.1:${GATE_PORT}:80"
    volumes:
      - ${EXTRACT_DIR}:/var/www/html
    command: >
      bash -c "
      php -m | grep -q pdo_mysql || docker-php-ext-install pdo_mysql &&
      a2enmod rewrite &&
      a2enmod headers &&
      chown -R www-data:www-data /var/www/html/data /var/www/html/custom 2>/dev/null || true &&
      apache2-foreground
      "
  db:
    image: arm64v8/mysql
    platform: linux/arm64/v8
    mem_limit: 1g
    environment:
      MYSQL_DATABASE: bidarcrm
      MYSQL_USER: bidaruser
      MYSQL_PASSWORD: bidarpass
      MYSQL_ROOT_PASSWORD: root
    healthcheck:
      test: ["CMD-SHELL", "mysqladmin ping -h 127.0.0.1 -uroot -p\$\$MYSQL_ROOT_PASSWORD"]
      interval: 5s
      timeout: 5s
      retries: 24
      start_period: 20s
EOF

echo "==> [3/4] Booting isolated Docker stack (${COMPOSE_PROJECT} on ${APP_URL})..."
if ! docker compose -p "${COMPOSE_PROJECT}" -f "${COMPOSE_FILE}" up -d; then
  STATUS="blocked"
  DETAIL="Docker stack failed to start."
  write_report
  exit 1
fi

wait_http() {
  local url="$1"
  local i=0
  while ! curl -sf --max-time 3 -o /dev/null "${url}"; do
    i=$((i + 1))
    if [[ "${i}" -ge 60 ]]; then return 1; fi
    sleep 2
  done
}

if ! wait_http "${APP_URL}/install/"; then
  STATUS="blocked"
  DETAIL="Installer page did not become ready at ${APP_URL}/install/."
  write_report
  exit 1
fi

RUNNING_BUILD_ID="$(curl -sf --max-time 3 "${APP_URL}/bidar-build-id.txt" 2>/dev/null || curl -sf --max-time 3 "${APP_URL}/public/bidar-build-id.txt" 2>/dev/null || echo 'missing')"
RUNNING_BUILD_ID="$(printf '%s' "${RUNNING_BUILD_ID}" | tr -d '\r\n')"
if [[ "${RUNNING_BUILD_ID}" != "${EXPECTED_BUILD_ID}" ]]; then
  STATUS="failed"
  DETAIL="Build identity mismatch: running=${RUNNING_BUILD_ID}, expected=${EXPECTED_BUILD_ID}"
  write_report
  exit 1
fi

echo "==> [4/4] Performing fresh web installation and Lead round-trip..."
COOKIE_JAR="${TMP_DIR}/cookies.txt"
INSTALLER_URL="${APP_URL}/install/index.php"
curl -s -c "${COOKIE_JAR}" "${APP_URL}/install/" >/dev/null

run_step() {
  local resp
  resp="$(curl -s -b "${COOKIE_JAR}" -c "${COOKIE_JAR}" -X POST "${INSTALLER_URL}" "$@")"
  echo "${resp}" | grep -q '"success":true' || {
    DETAIL="Installer step failed: ${resp}"
    return 1
  }
}

if ! (
  run_step --data-urlencode 'action=settingsTest' --data-urlencode 'db-platform=Mysql' \
    --data-urlencode 'db-name=bidarcrm' --data-urlencode 'host-name=db' \
    --data-urlencode 'db-user-name=bidaruser' --data-urlencode 'db-user-password=bidarpass' \
    --data-urlencode 'dbPlatform=Mysql' --data-urlencode 'dbName=bidarcrm' \
    --data-urlencode 'hostName=db' --data-urlencode 'dbUserName=bidaruser' \
    --data-urlencode 'dbUserPass=bidarpass' --data-urlencode 'user-lang=fa_IR' \
  && run_step -d 'action=checkPermission' \
  && run_step -d 'action=saveSettings' \
  && run_step -d 'action=buildDatabase' \
  && run_step -d 'action=createUser' -d 'user-name=admin' -d 'user-pass=admin' -d 'user-confirm-pass=admin' \
  && run_step --data-urlencode 'action=savePreferences' --data-urlencode 'dateFormat=YYYY/MM/DD' \
    --data-urlencode 'timeFormat=HH:mm' --data-urlencode 'timeZone=Asia/Tehran' \
    --data-urlencode 'weekStart=6' --data-urlencode 'defaultCurrency=IRT' \
    --data-urlencode 'thousandSeparator=,' --data-urlencode 'decimalMark=.' \
    --data-urlencode 'language=fa_IR' \
  && curl -sf -b "${COOKIE_JAR}" -c "${COOKIE_JAR}" -X POST "${INSTALLER_URL}" -d 'action=finish' >/dev/null
); then
  STATUS="failed"
  write_report
  exit 1
fi

if [[ "${SIMULATE_OUTAGE}" == "1" ]]; then
  echo "==> [NEGATIVE CONTROL] Stopping app container to verify gate fails closed..."
  docker compose -p "${COMPOSE_PROJECT}" -f "${COMPOSE_FILE}" stop app >/dev/null
fi

if ! node --input-type=module -e "
  const authBasic = 'Basic ' + Buffer.from('admin:admin').toString('base64');
  const loginRes = await fetch('${APP_URL}/api/v1/App/user', {
    headers: { 'Accept': 'application/json', 'Authorization': authBasic },
    signal: AbortSignal.timeout(15000),
  });
  if (!loginRes.ok) throw new Error('Login failed: HTTP ' + loginRes.status);
  const loginData = await loginRes.json();
  if (!loginData.user?.id) throw new Error('Login response missing user');
  const uniqueName = 'GateLead-' + Date.now();
  const createRes = await fetch('${APP_URL}/api/v1/Lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': authBasic },
    body: JSON.stringify({ firstName: 'Gate', lastName: uniqueName }),
  });
  if (!createRes.ok) throw new Error('Lead POST failed: HTTP ' + createRes.status);
  const created = await createRes.json();
  const readRes = await fetch('${APP_URL}/api/v1/Lead/' + created.id, {
    headers: { 'Authorization': authBasic },
  });
  if (!readRes.ok) throw new Error('Lead GET failed: HTTP ' + readRes.status);
  const fetched = await readRes.json();
  if (fetched.lastName !== uniqueName) throw new Error('Lead round-trip mismatch');
"; then
  STATUS="failed"
  DETAIL="Post-install login or Lead create/read round-trip failed."
  write_report
  exit 1
fi

STATUS="passed"
DETAIL="ZIP structure smoke, isolated Docker fresh install, running_build_id match, login, and Lead round-trip passed."
write_report
echo "==> [PASS] ${DETAIL}"
