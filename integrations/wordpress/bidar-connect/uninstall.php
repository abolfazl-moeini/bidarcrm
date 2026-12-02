<?php
/**
 * Uninstall cleanup for Bidar Connect.
 *
 * Removes the stored option. Pending one-time admin notices are
 * short-lived transients (5 minutes) and expire on their own.
 * No tables or other data are touched.
 *
 * @package BidarConnect
 */

defined('WP_UNINSTALL_PLUGIN') || exit;

delete_option('bidar_connect_settings');
