@wave-3 @deals-list @selected-export
Feature: Deal list KPIs, bulk selection, and selected opportunity export

  Scenario: Export includes the selected deal only
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin exports one selected opportunity from the deals list
    Then the downloaded CSV contains only the selected deal, the four KPI cards are interactive, and the list remains available after reload
