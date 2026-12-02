@planned @wave-4 @reports @sales-analytics
Feature: Lead Source Effectiveness Report in Sales Analytics (تحلیل فروش ← شیوه آشنایی)

  @scenario-25
  Scenario: Sales manager compares open, lost, and won deals per lead source by count and amount
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/reports" and opens "تحلیل فروش" ← "شیوه آشنایی"
    And admin sets the report period to "ماه جاری"
    And admin switches between "بر محور شیوه آشنایی" and "بر محور زمان" tabs
    And admin applies available user, source, and group filters and toggles between "تعداد" and "مبلغ"
    Then the report renders horizontal bars for "جاری", "ناموفق", and "موفق", includes "تعیین نشده", and has a print action with clean console and network
