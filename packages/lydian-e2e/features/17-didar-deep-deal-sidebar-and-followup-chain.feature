Feature: Deep Didar Deal Sidebar Lost, Multi-Item Total, Pinned Navigation Persistence, and Follow-Up Chaining

  Scenario: Admin tests multi-item calculation, pinned deal persistence across reload, DealDetail Lost button, and follow-up chaining
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله جامع تمدید" with amount "1000000" from Kanban
    And admin adds deal item qty "2" unitPrice "5000000" discount "10" and verifies recalculated total "۹,۰۰۰,۰۰۰"
    And admin adds deal item qty "1" unitPrice "3000000" discount "0" and verifies recalculated total "۱۲,۰۰۰,۰۰۰"
    And admin pins the open deal and checks pinned shortcuts menu
    And admin navigates via sidebar to "/dashboard"
    And admin reloads on Dashboard, clicks pinned deal "معامله جامع تمدید" in header menu, and verifies DealDetail navigation
    And admin clicks Lost button inside DealDetailPage and submits reason "قیمت بالا بود"
    And admin navigates via sidebar to "/activities"
    And admin creates task "تماس تمدید اشتراک", clicks its completion checkbox, and verifies follow-up banner
    And admin clicks follow-up banner button to chain a follow-up activity "پیگیری پرداخت تمدید"
    Then admin proves UI contains "پیگیری پرداخت تمدید" after reload with clean console and network
