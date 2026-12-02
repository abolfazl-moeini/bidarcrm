@wave-4 @integrations @woocommerce
Feature: WooCommerce order synchronization and idempotent deal creation

  @scenario-57
  Scenario: Admin configures the signed WooCommerce webhook and order sync is idempotent
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin configures a signed WooCommerce order mapping
    And the same signed WooCommerce order is delivered twice
    Then one mapped deal and its SKU product persist after reload with a clean network

  @scenario-58 @sepidar @accounting
  Scenario: Invoice lines show live Sepidar stock and credentials stay masked
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin configures Sepidar stock lookup against a local ERP fixture
    Then invoice line shows low stock and the saved ERP password stays masked after reload
