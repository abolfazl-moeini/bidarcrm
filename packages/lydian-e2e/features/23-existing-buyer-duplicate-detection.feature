@planned @wave-1 @deals
Feature: Two-Pane Deal Create Modal, Existing Buyer Lock, Customer 360 Preview and Inline Products

  Scenario: Sales rep selects an existing buyer when creating a renewal deal and sees read-only lock notice
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban"
    And admin opens "افزودن معامله" and selects existing contact "خانم احمدزاده"
    Then admin sees notice "این خریدار قبلا در دیدار شما ثبت شده است" with locked phone/email fields
    And admin enters deal title "تمدید اشتراک سالانه" and saves without creating duplicate contact

  @deal-create-new-buyer-and-company
  Scenario: Sales rep creates a deal with brand-new contact and company in two-pane DealCreateModal
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban" and clicks "افزودن معامله"
    And admin types new contact name "محمد احمدی" (showing blue "جدید" badge) and new company "سرو" (showing blue "جدید" badge)
    And admin sees auto-generated deal title and edits it to "درخواست پکیج آموزشی"
    And in the left "اطلاعات خریدار" tab, admin fills mobile, email (using "افزودن ایمیل جدید"), phone (using "افزودن شماره جدید"), group and contact custom fields
    And admin sets pipeline, stage bar, lead source, visibility "فقط مسئول", and clicks "ذخیره معامله"
    Then the deal card appears in the selected Kanban stage and the stage count and total amount update

  @deal-create-inline-products
  Scenario: Sales rep adds products with quantity and discount inside DealCreateModal and optionally saves as Won
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/kanban" and clicks "افزودن معامله"
    And admin opens the "افزودن محصول" tab, selects "بیمه ثالث", sets quantity, unit price, and discount percent
    Then the totals row calculates total product count and final amount
    When admin clicks "ذخیره معامله" (or "ذخیره به صورت فروش موفق")
    Then the Kanban card displays the product count badge "۱ محصول" and calculated deal amount
