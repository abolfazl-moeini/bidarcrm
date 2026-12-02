#!/usr/bin/env bash
# ==============================================================================
# BidarCRM - One-Command Demo Environment
#
# Starts the Docker demo, installs BidarCRM if needed, seeds a clean Persian
# B2B demo dataset and prints the credentials for the three demo identities:
#
#   sales   / sales123    Sales representative (own records only)
#   manager / manager123  Sales director (all records + reports)
#   admin   / admin       System administrator (settings + administration)
#
# Usage:
#   bash scripts/demo-up.sh                 # start / resume, keep saved data
#   bash scripts/demo-up.sh --reset         # wipe DB and rebuild a pristine demo
#   bash scripts/demo-up.sh --reset --open  # also open the browser
#   bash scripts/demo-up.sh --verify        # run the HTTP smoke checks only
#
# The database volume persists between runs unless --reset is passed. This lets
# the presenter create records during the demo and find them on the next run.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
COMPOSE_FILE="${ROOT_DIR}/docker-compose.lydian.yml"
RELEASE_DIR="${ROOT_DIR}/build/release"
APP_URL="http://127.0.0.1:18089"
APP_CONTAINER="bidar-lydian-app"
DB_CONTAINER="bidar-lydian-db"
DB_NAME="bidarcrm"
DB_USER="bidaruser"
DB_PASS="bidarpass"
WP_MULTISITE_DIR="${WP_MULTISITE_DIR:-/Users/moeini/Dev/multisite}"
WP_DEMO_SLUG="radman-demo"
WP_DEMO_URL="https://multisite.test/${WP_DEMO_SLUG}"
WP_CONTAINER="multisite-wordpress-1"

DO_RESET=0
DO_OPEN=0
VERIFY_ONLY=0

for argument in "$@"; do
    case "${argument}" in
        --reset) DO_RESET=1 ;;
        --open) DO_OPEN=1 ;;
        --no-open) DO_OPEN=0 ;;
        --verify) VERIFY_ONLY=1 ;;
        -h|--help)
            sed -n '2,20p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
            exit 0
            ;;
        *)
            echo "Unknown option: ${argument}" >&2
            exit 2
            ;;
    esac
done

say() {
    printf '\n\033[1;36m%s\033[0m\n' "$*"
}

fail() {
    printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2
    exit 1
}

wait_for() {
    local description="$1"
    local command="$2"
    local attempts="${3:-60}"
    local index=0

    while ! eval "${command}" >/dev/null 2>&1; do
        index=$((index + 1))
        if [ "${index}" -ge "${attempts}" ]; then
            return 1
        fi
        sleep 2
    done
}

# ------------------------------------------------------------------------------
# 1. Docker daemon
# ------------------------------------------------------------------------------
start_docker_if_needed() {
    if curl -s --max-time 2 --unix-socket "${HOME}/.docker/run/docker.sock" http://localhost/_ping 2>/dev/null | grep -q 'OK'; then
        return
    fi

    say "Starting Docker Desktop..."
    open -a Docker >/dev/null 2>&1 || open /Applications/Docker.app >/dev/null 2>&1 || true

    if ! wait_for "Docker daemon" "curl -s --max-time 2 --unix-socket '${HOME}/.docker/run/docker.sock' http://localhost/_ping | grep -q OK" 90; then
        fail "Docker Desktop did not become ready. Open it manually and retry."
    fi
}

# ------------------------------------------------------------------------------
# 2. Release tree
# ------------------------------------------------------------------------------
ensure_release() {
    if [ ! -f "${RELEASE_DIR}/bootstrap.php" ]; then
        say "Release tree is missing; building it (this can take several minutes)..."
        bash "${ROOT_DIR}/scripts/build-release.sh"
    fi
}

sync_release_with_source() {
    say "Syncing the demo release with the current front-end and extensions..."
    if command -v npm >/dev/null 2>&1 && [ -d "${ROOT_DIR}/apps/web/node_modules" ]; then
        npm --prefix "${ROOT_DIR}/apps/web" run build >/dev/null
        rsync -a --delete "${ROOT_DIR}/apps/web/dist/" "${RELEASE_DIR}/public/app/"
    else
        echo "  (npm or node_modules unavailable; keeping the prebuilt SPA bundle)"
    fi
    for module in bidar-sales bidar-iran bidar-brand bidar-theme; do
        source_dir="${ROOT_DIR}/extensions/${module}"
        [ -d "${source_dir}" ] || continue
        case "${module}" in
            bidar-sales) target="BidarSales" ;;
            bidar-iran) target="BidarIran" ;;
            bidar-brand) target="BidarBrand" ;;
            bidar-theme) target="BidarTheme" ;;
        esac
        rsync -a \
            --exclude 'tests' --exclude 'src' --exclude '*.test.*' --exclude 'phpunit.xml*' \
            "${source_dir}/" "${RELEASE_DIR}/custom/Espo/Modules/${target}/"
    done
}

# ------------------------------------------------------------------------------
# 3. Installer (fresh database)
# ------------------------------------------------------------------------------
install_if_needed() {
    local installed=0
    if [ -f "${RELEASE_DIR}/data/config-internal.php" ] && grep -q "'isInstalled' => true" "${RELEASE_DIR}/data/config-internal.php" 2>/dev/null; then
        installed=1
    fi

    if [ "${DO_RESET}" -eq 1 ]; then
        installed=0
    fi

    # A missing Docker volume leaves config-internal.php behind while the database
    # is empty. Verify the admin API before trusting the installation marker.
    if [ "${installed}" -eq 1 ]; then
        if curl -sf --max-time 5 -u admin:admin "${APP_URL}/api/v1/App/user" >/dev/null 2>&1; then
            return
        fi
        installed=0
    fi

    if [ "${DO_RESET}" -eq 1 ]; then
        say "Wiping the demo database (--reset)..."
        docker exec "${DB_CONTAINER}" mysql -uroot -proot -e "DROP DATABASE IF EXISTS ${DB_NAME}; CREATE DATABASE ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" \
            || fail "Could not reset the demo database."
        rm -f "${RELEASE_DIR}/data/config-internal.php" "${RELEASE_DIR}/data/state.php" "${RELEASE_DIR}/install/config.php"
        rm -rf "${RELEASE_DIR}/data/cache/"*
    else
        # Never destroy an existing database implicitly. Only a genuinely empty
        # database may be installed over without --reset.
        local table_count
        table_count="$(docker exec "${DB_CONTAINER}" mysql -N -B -uroot -proot -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${DB_NAME}';" 2>/dev/null || echo 1)"
        if [ "${table_count}" != "0" ]; then
            fail "An existing demo database was found but the installation is not healthy. Re-run with --reset to wipe it deliberately."
        fi
    fi

    say "Installing BidarCRM into a fresh database..."

    wait_for "installer page" "curl -sf --max-time 3 -o /dev/null '${APP_URL}/install/'" 60 \
        || fail "The installer page did not load."

    local cookie_jar
    cookie_jar="$(mktemp -t bidar-install-cookies.XXXXXX)"
    local installer_url="${APP_URL}/install/index.php"

    curl -s -c "${cookie_jar}" "${APP_URL}/install/" >/dev/null

    local step
    step="$(curl -s -b "${cookie_jar}" -c "${cookie_jar}" -X POST "${installer_url}" \
        --data-urlencode 'action=settingsTest' \
        --data-urlencode 'db-platform=Mysql' \
        --data-urlencode 'db-driver=' \
        --data-urlencode 'db-name='"${DB_NAME}" \
        --data-urlencode 'host-name=db' \
        --data-urlencode 'db-user-name='"${DB_USER}" \
        --data-urlencode 'db-user-password='"${DB_PASS}" \
        --data-urlencode 'dbPlatform=Mysql' \
        --data-urlencode 'dbName='"${DB_NAME}" \
        --data-urlencode 'hostName=db' \
        --data-urlencode 'dbUserName='"${DB_USER}" \
        --data-urlencode 'dbUserPass='"${DB_PASS}" \
        --data-urlencode 'dbDriver=' \
        --data-urlencode 'user-lang=fa_IR')"
    echo "${step}" | grep -q '"success":true' || fail "Database connection test failed: ${step}"

    step="$(curl -s -b "${cookie_jar}" -c "${cookie_jar}" -X POST "${installer_url}" -d 'action=checkPermission')"
    echo "${step}" | grep -q '"success":true' || fail "Permission check failed: ${step}"

    step="$(curl -s -b "${cookie_jar}" -c "${cookie_jar}" -X POST "${installer_url}" -d 'action=saveSettings')"
    echo "${step}" | grep -q '"success":true' || fail "Could not save database settings: ${step}"

    step="$(curl -s -b "${cookie_jar}" -c "${cookie_jar}" -X POST "${installer_url}" -d 'action=buildDatabase')"
    echo "${step}" | grep -q '"success":true' || fail "Could not build the database: ${step}"

    step="$(curl -s -b "${cookie_jar}" -c "${cookie_jar}" -X POST "${installer_url}" \
        -d 'action=createUser' \
        -d 'user-name=admin' \
        -d 'user-pass=admin' \
        -d 'user-confirm-pass=admin')"
    echo "${step}" | grep -q '"success":true' || fail "Could not create the admin user: ${step}"

    step="$(curl -s -b "${cookie_jar}" -c "${cookie_jar}" -X POST "${installer_url}" \
        --data-urlencode 'action=savePreferences' \
        --data-urlencode 'dateFormat=YYYY/MM/DD' \
        --data-urlencode 'timeFormat=HH:mm' \
        --data-urlencode 'timeZone=Asia/Tehran' \
        --data-urlencode 'weekStart=6' \
        --data-urlencode 'defaultCurrency=IRT' \
        --data-urlencode 'thousandSeparator=,' \
        --data-urlencode 'decimalMark=.' \
        --data-urlencode 'language=fa_IR')"
    echo "${step}" | grep -q '"success":true' || fail "Could not save regional preferences: ${step}"

    curl -s -b "${cookie_jar}" -c "${cookie_jar}" -X POST "${installer_url}" -d 'action=finish' >/dev/null
    rm -f "${cookie_jar}"

    wait_for "admin API" "curl -sf -u admin:admin '${APP_URL}/api/v1/App/user'" 60 \
        || fail "BidarCRM was installed but the admin API is not responding."
}

# ------------------------------------------------------------------------------
# 4. Demo data
# ------------------------------------------------------------------------------
seed_demo() {
    docker exec "${APP_CONTAINER}" mkdir -p /var/www/html/scripts
    docker cp "${ROOT_DIR}/scripts/seed-demo-access.php" "${APP_CONTAINER}:/var/www/html/scripts/seed-demo-access.php" >/dev/null
    docker cp "${ROOT_DIR}/scripts/seed-sample-data.php" "${APP_CONTAINER}:/var/www/html/scripts/seed-sample-data.php" >/dev/null

    say "Applying metadata and schema changes..."
    docker exec "${APP_CONTAINER}" php command.php rebuild >/dev/null 2>&1 || true

    say "Creating demo users and roles..."
    docker exec "${APP_CONTAINER}" php scripts/seed-demo-access.php users

    say "Seeding Persian B2B demo records..."
    docker exec "${APP_CONTAINER}" php scripts/seed-sample-data.php | tail -25

    say "Adding presentation fixtures and ownership..."
    docker exec "${APP_CONTAINER}" php scripts/seed-demo-access.php all

    docker exec "${APP_CONTAINER}" php command.php rebuild >/dev/null 2>&1 || true
    docker exec "${APP_CONTAINER}" php command.php clear-cache >/dev/null 2>&1 || true
}

# ------------------------------------------------------------------------------
# 4b. WordPress Multisite Demo Site (radman-demo + Bidar Connect)
# ------------------------------------------------------------------------------
ensure_wp_demo() {
    [ -f "${WP_MULTISITE_DIR}/docker-compose.yml" ] || return 0

    say "Ensuring WordPress Multisite demo site (${WP_DEMO_URL}/)..."
    docker compose -f "${WP_MULTISITE_DIR}/docker-compose.yml" up -d db wordpress >/dev/null 2>&1 || true
    docker network inspect shared_net >/dev/null 2>&1 && \
        docker network connect --alias bidar-crm.test shared_net "${APP_CONTAINER}" 2>/dev/null || true

    if [ ! -f "${ROOT_DIR}/dist/bidar-connect-0.1.0.zip" ] && [ -x "${ROOT_DIR}/scripts/build-bidar-connect.sh" ]; then
        bash "${ROOT_DIR}/scripts/build-bidar-connect.sh" >/dev/null
    fi
    if [ -f "${ROOT_DIR}/dist/bidar-connect-0.1.0.zip" ] && [ -d "${WP_MULTISITE_DIR}/wp-content/plugins" ]; then
        unzip -qo "${ROOT_DIR}/dist/bidar-connect-0.1.0.zip" -d "${WP_MULTISITE_DIR}/wp-content/plugins/"
    fi

    if docker ps --format '{{.Names}}' | grep -qx "${WP_CONTAINER}"; then
        docker exec "${WP_CONTAINER}" bash -c "
            wp site list --field=url --allow-root --skip-plugins | grep -q '/${WP_DEMO_SLUG}/' || \
                wp site create --slug='${WP_DEMO_SLUG}' --title='شرکت تجهیزات هوشمند رادمان' --email='demo@radman-smart.ir' --allow-root --skip-plugins >/dev/null
            wp user get bidardemo --field=ID --allow-root --skip-plugins >/dev/null 2>&1 || \
                wp user create bidardemo bidardemo@radman-smart.ir --user_pass='bidar123' --role=administrator --url='${WP_DEMO_URL}/' --allow-root --skip-plugins >/dev/null
            wp user set-role bidardemo administrator --url='${WP_DEMO_URL}/' --allow-root --skip-plugins >/dev/null 2>&1 || true
            wp plugin activate bidar-connect --url='${WP_DEMO_URL}/' --allow-root --skip-plugins >/dev/null 2>&1 || true
        " || true

        local current_wp_key
        current_wp_key="$(docker exec "${WP_CONTAINER}" php -r '
            require "/var/www/html/wp-load.php";
        ' 2>/dev/null || true)"
        current_wp_key="$(docker exec "${WP_CONTAINER}" wp option get bidar_connect_settings --format=json --url="${WP_DEMO_URL}/" --allow-root --skip-plugins 2>/dev/null | sed -n 's/.*"api_key":"\([^"]*\)".*/\1/p')"

        if [ "${DO_RESET}" -eq 1 ] || [ -z "${current_wp_key}" ]; then
            local api_resp new_key
            api_resp="$(curl -s -u admin:admin -X POST "${APP_URL}/api/v1/BidarUserApiKey" \
                -H 'Content-Type: application/json' \
                -d '{"name":"وردپرس رادمان (multisite.test)"}' 2>/dev/null || true)"
            new_key="$(printf '%s' "${api_resp}" | sed -n 's/.*"plainKey":"\([^"]*\)".*/\1/p')"
            if [ -n "${new_key}" ]; then
                docker exec "${WP_CONTAINER}" wp option update bidar_connect_settings \
                    "{\"base_url\":\"http://bidar-crm.test/api/v1\",\"api_key\":\"${new_key}\",\"crm_user_id\":\"1\",\"crm_user_name\":\"Admin\",\"last_test_lead\":[]}" \
                    --format=json --url="${WP_DEMO_URL}/" --allow-root --skip-plugins >/dev/null 2>&1 || true
            fi
        fi
    fi
}

# ------------------------------------------------------------------------------
# 5. Smoke checks
# ------------------------------------------------------------------------------
api_status() {
    curl -s -o /dev/null -w '%{http_code}' --max-time 5 -u "$1" "${APP_URL}/api/v1/App/user"
}

count_records() {
    curl -s --max-time 5 -u "$1" "${APP_URL}/api/v1/Opportunity?maxSize=1&select=id" 2>/dev/null \
        | sed -n 's/.*"total":\([0-9]*\).*/\1/p'
}

verify_demo() {
    local status
    for credential in admin:admin sales:sales123 manager:manager123; do
        status="$(api_status "${credential}")"
        [ "${status}" = "200" ] || fail "Login failed for ${credential%%:*} (HTTP ${status})."
    done

    local sales_total manager_total
    sales_total="$(count_records sales:sales123)"
    manager_total="$(count_records manager:manager123)"
    [ -n "${sales_total}" ] && [ -n "${manager_total}" ] || fail "Could not read demo opportunity counts."

    say "Demo is ready"
    printf '  URL       : %s/app/\n' "${APP_URL}"
    printf '  Sales     : sales / sales123      (own records: %s opportunities)\n' "${sales_total}"
    printf '  Manager   : manager / manager123  (all records: %s opportunities)\n' "${manager_total}"
    printf '  Admin     : admin / admin         (settings and administration)\n'
    printf '  Public    : %s/app/lead-capture\n' "${APP_URL}"
    if docker ps --format '{{.Names}}' | grep -qx "${WP_CONTAINER}"; then
        local wp_code
        wp_code="$(curl -sk -o /dev/null -w '%{http_code}' --max-time 5 "${WP_DEMO_URL}/" || echo 000)"
        printf '  WP Demo   : %s/ (HTTP %s)\n' "${WP_DEMO_URL}" "${wp_code}"
        printf '  WP Admin  : %s/wp-admin/options-general.php?page=bidar-connect (bidardemo / bidar123)\n' "${WP_DEMO_URL}"
    fi
    printf '\n  Tip: run "bash scripts/demo-up.sh --reset" for a pristine dataset.\n'
}

# ------------------------------------------------------------------------------
# Main
# ------------------------------------------------------------------------------
start_docker_if_needed

if [ "${VERIFY_ONLY}" -eq 1 ]; then
    verify_demo
    exit 0
fi

ensure_release
sync_release_with_source

say "Starting BidarCRM containers..."
docker compose -f "${COMPOSE_FILE}" up -d db app

wait_for "database" "docker exec '${DB_CONTAINER}' mysqladmin ping -h 127.0.0.1 -u'${DB_USER}' -p'${DB_PASS}'" 60 \
    || fail "Database container did not become ready."

wait_for "application" "curl -sf --max-time 3 '${APP_URL}/app/'" 90 \
    || fail "Application did not become ready at ${APP_URL}/app/."

install_if_needed
seed_demo
ensure_wp_demo
verify_demo

if [ "${DO_OPEN}" -eq 1 ]; then
    open "${APP_URL}/app/"
fi
