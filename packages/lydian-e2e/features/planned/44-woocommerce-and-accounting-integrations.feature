@planned @wave-4 @integrations @woocommerce @accounting @security
Feature: WooCommerce Store Integration and Sepidar/Dasht Accounting with Real-Time Inventory Check

  @scenario-57
  Scenario: Admin configures WooCommerce 5-field status mapping, currency conversion, and verifies idempotent order sync
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin copies the API Key from "تنظیمات" ← "اتصال به سرورهای دیگر" and configures WooCommerce order mapping (pipeline, stage, assignee, status, visibility), 15-minute abandoned-order delay, auto-SKU, and Rial/Toman conversion
    And an order webhook syncs twice for the same WooCommerce order ID
    Then the deal is created in the mapped pipeline/stage with converted currency and re-syncing updates the existing deal without creating a duplicate

  @scenario-58 @security
  Scenario: Admin connects Sepidar/Dasht accounting (masked credentials) and sees live inventory status on deal invoice
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin configures "اتصال به سرورهای دیگر" ← "اتصال به سپیدار" with IP, port, credentials, and field mapping and saves
    And admin opens a deal invoice/proforma
    Then each line item displays real-time inventory indicator (green available, yellow low stock, red SKU mismatch) and saved credentials remain masked after reload with clean console and network
