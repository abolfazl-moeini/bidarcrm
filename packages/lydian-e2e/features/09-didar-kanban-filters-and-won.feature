Feature: Didar Kanban Filters, Rotten Deals Toggle and Won Disposition

  Scenario: Admin filters Kanban deals, toggles rotten deals, and closes a deal as Won
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin filters Kanban by rotten deals and search "معامله" then clears filter
    And admin drags the first deal in column 0 to Won column
    Then admin proves UI contains "موفق (برنده)" after reload with clean console and network
