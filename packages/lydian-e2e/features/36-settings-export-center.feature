@wave-3 @settings @export
Feature: Settings export center and expiring XLSX history

  @scenario-37
  Scenario: Admin exports multiple modules and downloads the workbook after reload
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin creates and downloads a multi-module Excel export
    Then the export job and XLSX workbook persist after reload with clean console and network
