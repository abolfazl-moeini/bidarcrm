Feature: Strict TDD Business Invariants (Task Completion, Deal Item Recalculation, and Search Navigation)

  Scenario: Admin verifies strict business invariants across Deal Items, Task Completion, and Global Search Navigation
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله کنترل دقیق" with amount "10000000" from Kanban
    And admin adds deal item qty "2" unitPrice "5000000" discount "10" and verifies recalculated total "۹,۰۰۰,۰۰۰"
    And admin navigates via sidebar to "/activities"
    And admin creates task "تسک کنترل تکمیل", clicks its completion checkbox, and verifies follow-up banner
    And admin searches "معامله" in global search, selects first result via keyboard, and verifies URL changes
    Then admin proves UI contains "بیدار" after reload with clean console and network
