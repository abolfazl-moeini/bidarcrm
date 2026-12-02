@planned @wave-1 @invoice
Feature: Deal Proforma/Invoice Suite, Custom Templates, Print Format, Customer Discount and Online Payment Link

  Scenario: Sales rep adds deal items with 10% tax and global discount and generates payment link
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin creates a deal named "معامله فاکتور آنلاین" with amount "20000000" from Kanban
    And admin adds deal item qty "2" unitPrice "10000000" discount "0" with global discount "2000000" and tax "10"
    And admin verifies final proforma total is "۱۹,۸۰۰,۰۰۰"
    And admin clicks "ارسال لینک پرداخت" and verifies the disabled gateway rejects safely without exposing a payment URL
    Then admin proves UI contains "۱۹,۸۰۰,۰۰۰" after reload with clean console and network

  @scenario-40 @scenario-41
  Scenario: Admin creates custom invoice print template and configures financial print columns and numbering
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "تنظیمات پایه" ← "قالب اختصاصی فاکتور"
    And admin creates a "Lydian Proforma" template with custom color, table borders, and logo under 100KB, previews print, and saves
    And admin opens "تنظیمات مالی و چاپ فاکتور", selects "بوردری" layout, landscape orientation, toggles tax column, and sets starting invoice number
    Then printing a proforma on a deal lists only matching "Lydian Proforma" templates, renders the configured columns/numbering, and remembers the selected template

  @scenario-42 @scenario-70
  Scenario: Sales rep issues multiple proformas, applies per-contact discount %, clones, and converts one-way to final invoice
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens a deal for a contact with custom discount field "10" and clicks "ایجاد فاکتور/ پیش‌فاکتور"
    And admin clicks "اعمال درصد تخفیف شخص/شرکت", saves proforma #1, clicks "ایجاد مشابه" for proforma #2, and converts proforma #2 via "تبدیل پیش‌فاکتور به فاکتور"
    And admin deletes unused proforma #1
    Then the final invoice is listed in "فاکتورها / پیش‌فاکتورها" with the 10% contact discount applied and deleted proforma number is released for reuse after reload with clean console and network
