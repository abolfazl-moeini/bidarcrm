Feature: Kanban Drag-and-Drop Automatic Column Count and Total Amount Update

  Scenario: Admin drags a deal between Kanban columns and verifies both column counters and totals update
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin drags deal from column 0 to column 1 and verifies both column counts and totals update
    Then admin proves UI contains "کاریز اصلی فروش" after reload with clean console and network
