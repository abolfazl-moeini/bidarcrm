Feature: Kanban Pipeline, Deal Creation, Drag-and-Drop and Deal Detail

  Scenario: Admin drags a deal on Kanban, creates a deal, and logs a note on detail page
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin drags the first deal in column 0 to column 1
    And admin creates a deal named "معامله سپهر" with amount "25000000" from Kanban
    And admin logs a note "یادداشت تست انسانی سپهر" on the open deal detail page
    Then admin proves UI contains "یادداشت تست انسانی سپهر" after reload with clean console and network
