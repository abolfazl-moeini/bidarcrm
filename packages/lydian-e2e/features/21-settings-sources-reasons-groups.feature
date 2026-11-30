@planned @wave-1 @settings
Feature: Settings Lead Sources with Ad Cost, Dynamic Loss Reasons, and Customer Groups

  Scenario: Sales manager configures lead sources with ad budget, custom loss reasons, and customer groups
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin opens "شیوه آشنایی" tab and creates source "کمپین اینستاگرام" with ad cost "50000000"
    And admin opens "دلایل شکست" tab and creates reason "عدم تطابق بودجه"
    And admin opens "گروه‌بندی مشتریان" tab and creates group "نمایندگان بیمه" with color
    Then admin proves UI contains "کمپین اینستاگرام" after reload with clean console and network

  @scenario-24
  Scenario: Sales manager creates a lead source, logs ad cost, toggles active status, and selects it on a new deal
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "شیوه آشنایی" tab
    And admin clicks "ایجاد شیوه آشنایی جدید", enters title "تبلیغات کلیکی" and saves
    And admin clicks "+$" on row "تبلیغات کلیکی" to log ad cost "25000000" and toggles status between "فعال" and "غیرفعال" back to "فعال"
    And admin navigates to "/kanban", clicks "افزودن معامله" and selects "تبلیغات کلیکی" from "شیوه آشنایی" dropdown
    Then the new deal is saved with lead source "تبلیغات کلیکی" and the sources table displays columns "عنوان", "هزینه" and "وضعیت"

  @scenario-26
  Scenario: Sales manager manages active and inactive loss reasons in settings and only active ones appear on deal loss
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "معاملات" ← "دلایل شکست معامله"
    And admin clicks "ایجاد دلیل شکست جدید", creates "قیمت بالا" and "پیگیری نامناسب", then edits "پیگیری نامناسب" to status "غیر فعال"
    And admin navigates to an open deal and clicks "ناموفق شد" to open "دلیل عدم موفق شدن معامله رو مشخص کنید"
    Then the loss reason dropdown contains "قیمت بالا" and does not show inactive reason "پیگیری نامناسب"

  @scenario-31
  Scenario: Sales manager creates hierarchical customer groups with color in settings and assigns them to contacts/deals
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "اشخاص و شرکت‌ها" ← "گروه‌بندی"
    And admin clicks "+" to create parent group "رشته تحصیلی" with sub-groups "معماری" and "کامپیوتر" and picks a custom color
    And admin opens "افزودن معامله", creates a new contact/deal and assigns group "رشته تحصیلی" and sub-group "معماری"
    Then the new group appears as a filter in the right sidebar of "اشخاص و شرکت‌ها" and displays its color bar on the contact card
