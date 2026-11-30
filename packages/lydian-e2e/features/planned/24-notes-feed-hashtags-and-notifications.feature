@planned @wave-3 @notes @notifications
Feature: Central Notes Feed, Preset Hashtags, @Mention, Team Comments and Header Notifications

  Scenario: Sales manager filters central notes feed by hashtag, posts a team comment, and opens a header notification
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/notes"
    And admin filters central notes feed by hashtag "#پیگیری_فوری" and posts comment "بررسی شد، قیمت تایید است"
    And admin clicks header notifications bell and clicks latest deal assignment notification
    Then admin proves UI contains "پرونده معامله" after reload with clean console and network

  @scenario-23
  Scenario: Mentioning a colleague with @ in a deal note triggers a bell notification and navigates to the deal
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin opens an existing deal detail page and clicks "ثبت یادداشت جدید"
    And admin types "@" in the note editor, selects colleague "سهراب کیانی", writes "لطفاً پیش‌فاکتور را بررسی کنید" and clicks "ثبت"
    Then the note appears in the deal timeline with the mentioned user highlighted
    And when the mentioned colleague logs in and clicks the header "اعلانات" bell
    Then an unread notification for the mention appears and clicking it navigates directly to that deal record

  @scenario-72
  Scenario: Admin defines preset hashtags in Settings Notes and filters central notes feed by hashtag
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings" and opens "یادداشت‌ها"
    And admin clicks "+" to define preset hashtag "#پیشنهادات" and saves
    And admin tags a deal note or activity completion outcome with "#پیشنهادات" and navigates to "/notes"
    Then filtering "/notes" by "#پیشنهادات" lists all tagged notes and activity outcomes after reload with clean console and network
