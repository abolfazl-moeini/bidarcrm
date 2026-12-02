Feature: Dashboard Jalali Period Filters and Persian CSV Export

  Scenario: Admin filters dashboard by Jalali periods and exports Contacts and Accounts CSV with UTF-8 BOM
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin switches Dashboard period to "ماه گذشته" and back to "ماه جاری"
    And admin navigates via sidebar to "/contacts"
    And admin exports CSV and verifies UTF-8 BOM response
    And admin navigates via sidebar to "/accounts"
    And admin exports CSV and verifies UTF-8 BOM response
    Then admin proves UI contains "شرکت‌ها" after reload with clean console and network
