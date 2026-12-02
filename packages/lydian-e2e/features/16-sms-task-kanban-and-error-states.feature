Feature: SMS Modal Validation, Task Kanban Board, and Invalid Deal Error Boundary

  Scenario: Admin tests SMS modal validation, Task Kanban view, and invalid Deal URL recovery
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/contacts"
    And admin opens SMS modal on first contact, selects template if available, and checks empty validation
    And admin navigates via sidebar to "/activities"
    And admin switches to Task Kanban on Activities and drags a task card across columns
    And admin navigates directly to invalid deal URL "/deals/nonexistent-deal-999" and verifies graceful error UI
    And admin navigates via sidebar to "/dashboard"
    Then admin proves UI contains "پیشخوان فروش بیدار" after reload allowing expected 404 on "nonexistent-deal-999"
