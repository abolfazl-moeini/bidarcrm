@planned @wave-4 @settings @multi-currency
Feature: Multi-Currency Configuration, Foreign-Currency Deals, and Currency-Filtered Reports

  @scenario-47
  Scenario: Admin enables multi-currency, creates USD with exchange rate, registers a USD deal, and filters reports
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "تنظیمات پایه" ← "چند ارزی"
    And admin sets base currency and adds currency "USD" with 3-letter ISO code, exchange rate, and decimal precision up to 7 digits
    And admin defines a USD price on a product, creates a deal in "USD" with that item, and navigates to "/reports"
    Then the deal and its line items persist in "USD" and reports filter cleanly by currency after reload with clean console and network
