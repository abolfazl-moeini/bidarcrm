@planned @wave-1 @payments @installments
Feature: Multi-Stage Installment Payments, Per-Installment Online Payment Links, and Payment Follow-Up Automation

  @scenario-43
  Scenario: Finance/sales rep creates installment schedule on a deal and sends online payment link for installment #1
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens an existing deal and navigates to the "درآمد" section
    And admin clicks "ایجاد پرداخت چند مرحله‌ای", enters total amount, installment count, interval, and start date, and edits installment #1 due date/amount
    And admin clicks the three-dot menu on installment #1 to copy or SMS the online payment link
    Then the "زمان‌بندی پرداخت" table calculates total value, paid amount, and remaining balance server-side, and upon online payment callback the installment icon turns green and logs a timeline note after reload with clean console and network

  @scenario-44
  Scenario: Admin enables installment follow-up activity automation and SMS due-date reminders
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "تنظیمات پرداخت" ← "اتوماسیون مدیریت پرداخت"
    And admin enables auto-creation of follow-up activities N days before due date and scheduled customer SMS reminders and saves
    Then settings persist after reload and online transactions appear in the "سابقه پرداخت‌های آنلاین" report with clean console and network
