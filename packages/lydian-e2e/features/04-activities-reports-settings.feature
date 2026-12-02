Feature: Activities, Jalali Calendar, Reports and Settings

  Scenario: Admin explores activities, Jalali calendar, reports and all settings tabs
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/activities"
    And admin cycles through Activities tabs and Jalali calendar months
    And admin navigates via sidebar to "/reports"
    And admin navigates via sidebar to "/settings"
    And admin cycles through all Settings tabs
    Then admin proves UI contains "تنظیمات سامانه بیدار" after reload with clean console and network
