@wave-2 @filters @advanced-filter
Feature: Saved and Shareable Advanced AND/OR Filters with Dynamic Relative Date Conditions and Custom Columns

  @scenario-64 @scenario-65
  Scenario: Sales manager saves and reapplies a public AND filter with relative dates and custom columns
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin creates a public saved opportunity filter with a dynamic date condition and custom columns
    And admin reloads and reapplies the saved opportunity filter
    Then the saved public filter and its custom columns persist after reload with clean console and network
