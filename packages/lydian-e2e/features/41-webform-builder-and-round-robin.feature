@wave-4 @settings @webform
Feature: Advanced Webform Builder with Round-Robin Fair Lead Distribution and Embed/QR Sharing

  @scenario-48
  Scenario: Admin builds a webform with round-robin assignees, title prefix, and verifies public submission distribution
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens the webform builder
    And admin configures a deal webform with two round-robin representatives
    And admin submits two public forms through the generated link
    Then the two deals retain the configured prefix and are assigned to different selected representatives after reload
