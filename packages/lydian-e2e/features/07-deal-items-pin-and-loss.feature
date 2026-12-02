Feature: Deal Items Proforma, Pinning and Lost Deal Reason

  Scenario: Admin adds a product item to a new deal, pins it, and records a lost deal reason
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله پیش‌فاکتور سپهر" with amount "10000000" from Kanban
    And admin adds a product item on the open deal detail page
    And admin pins the open deal and checks pinned shortcuts menu
    And admin navigates via sidebar to "/kanban"
    And admin drags deal from column 0 to Lost column and submits reason "قیمت بالا بود"
    Then admin proves UI contains "کاریز اصلی فروش" after reload with clean console and network
