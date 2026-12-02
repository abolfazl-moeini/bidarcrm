Feature: Lead Creation and One-Click Conversion to Deal

  Scenario: Admin creates a lead and converts it to a deal and contact
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/leads"
    And admin creates a lead "سرنخ سپهر" with phone "09129996789" and converts it to a deal
    Then admin proves UI contains "تبدیل‌شده" after reload with clean console and network
