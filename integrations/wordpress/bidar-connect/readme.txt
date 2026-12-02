=== Bidar Connect ===
Contributors: bidarcrm
Tags: crm, lead, api
Requires at least: 6.2
Tested up to: 6.7
Requires PHP: 8.1
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Connect a WordPress site to Bidar CRM with a personal API key.

== Description ==

Bidar Connect stores a CRM base URL and a personal API key, tests the
connection with `GET /App/user`, and can send a single test lead with
`POST /Lead`. The key is only ever sent in the `X-Api-Key` header and is
never shown in full after it is saved.

Phase 1 is intentionally minimal: no WooCommerce, no custom tables, no
cron, no bulk sending, and no webhooks. See the Phase 2 roadmap below.

== Installation ==

1. In the CRM panel, open Settings, API keys, create a key, and copy it.
   The full key is shown only once.
2. Upload `bidar-connect-0.1.0.zip` via Plugins, Add New, Upload, and
   activate the plugin.
3. Open Settings, Bidar Connect, enter the base URL
   (for example `https://crm.example.com/api/v1`) and paste the API key.
4. Press Test connection. On success the CRM user name is shown.
5. Optionally send one test lead from the same page.

== Frequently Asked Questions ==

= Where do I get an API key? =

In the CRM panel under Settings, API keys. Each site or integration
should have its own key with a clear name.

= The test succeeds but sending a lead fails with 403. =

The key inherits the permissions of its owner. The owner role must have
permission to create Leads.

= Is the key stored securely? =

The key is stored in `wp_options` with `autoload=false` and is never
printed in full in the admin. Delete it from this page when it is no
longer needed, and revoke it in the CRM panel.

== Changelog ==

= 0.1.0 =
* Initial release: settings page, connection test, single test lead,
  key deletion, and uninstall cleanup.

== Upgrade Notice ==

= 0.1.0 =
First release. No upgrade path needed.

== Phase 2 roadmap (not in this release) ==

WooCommerce order sync, HPOS support, form-builder integrations, product
sync, cron and bulk sending, server-side idempotency, key rotation UI,
and WordPress.org submission.
