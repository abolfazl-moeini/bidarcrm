@planned @wave-4 @settings @survey
Feature: Weighted Customer Satisfaction Survey Builder, Dispatch, and Aggregated Results

  @scenario-46
  Scenario: Admin builds a weighted survey, sends it from a contact profile, and reviews individual and aggregated scores
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "نظرسنجی" ← "ایجاد نظرسنجی جدید"
    And admin adds questions and weighted answer options and saves the survey
    And admin opens a contact profile, selects three-dot menu ← "نظرسنجی", and sends the survey link via SMS or email
    And the customer submits the public survey form
    Then the submitted response appears inside the contact profile and aggregated scores update in "نتیجه نظرسنجی" after reload with clean console and network
