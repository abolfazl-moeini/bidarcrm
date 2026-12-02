Feature: Headless App Authentication, Global Search and Theme Switching

  Scenario: Admin logs in, tests global search and theme toggle cleanly
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens global search with "Control+k" and searches "معامله"
    And admin closes global search with Escape and verifies no focus bounce
    And admin toggles the theme switch twice
    Then admin proves UI contains "پیشخوان فروش بیدار" after reload with clean console and network
