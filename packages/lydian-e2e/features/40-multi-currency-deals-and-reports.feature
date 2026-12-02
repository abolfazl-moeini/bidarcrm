@wave-4 @settings @multi-currency
Feature: Multi-Currency Configuration, Foreign-Currency Deals, and Currency-Filtered Reports

  @scenario-47
  Scenario: Admin enables multi-currency, creates USD with exchange rate, registers a USD deal, and filters reports
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin opens the "چند ارزی" settings tab and adds USD if it is missing
    And admin creates a deal in USD and reloads the reports filter
    Then the USD deal persists with its currency code and the report request filters by USD
