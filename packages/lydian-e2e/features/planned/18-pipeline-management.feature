@planned @wave-1 @pipeline
Feature: Pipeline Creation, Stage Ordering, Win Probability, Rotten/Stale Thresholds and Cross-Pipeline Move

  Scenario: Sales manager creates a new sales pipeline with custom stages and switches to it on Kanban
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin opens "مدیریت کاریزها" tab and clicks "ایجاد کاریز جدید"
    And admin enters pipeline title "طراحی سایت و سئو" and enables "فاسد شدن معامله"
    And admin adds stages "مذاکره اولیه" (30%), "ارسال پیشنهاد" (60%), "عقد قرارداد" (90%) and saves pipeline
    And admin navigates via sidebar to "/kanban"
    And admin selects pipeline "طراحی سایت و سئو" from pipeline selector
    And admin clicks edit pipeline pencil icon, deletes stage "ارسال پیشنهاد" migrating its deals to "عقد قرارداد", and saves
    Then admin proves UI contains "عقد قرارداد" after reload with clean console and network

  @scenario-34
  Scenario: Sales rep moves a deal card across pipelines to a specific target stage via bottom drop-zone
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin drags a deal card to the bottom drop-zone "انتقال به کاریز دیگر"
    And in the "انتقال به کاریز دیگر" modal, admin selects target "کاریز" and target "مرحله کاریز" and clicks "منتقل شود"
    Then the deal card disappears from the source pipeline (updating column count and amount) and appears in the selected stage of the target pipeline

  @scenario-71
  Scenario: Pipeline distinguishes rotten (gray), stage-stale (red), and global-stale (red) deal indicators
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens pipeline editor and configures stage "شاخص راکد" days, stage "شاخص فاسد" days, and pipeline "شاخص فاسد کلی" days and saves
    Then deals exceeding rotten threshold render with gray indicator (clearing upon new activity) and deals exceeding stage-stale or global-stale thresholds render with red "فاسد" or "فاسد کلی" badge after reload with clean console and network
