Feature: VoIP Incoming Call Floating Popup Toast

  Scenario: Admin receives an incoming VoIP call popup and interacts with it cleanly
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin receives an incoming VoIP call popup from "خانم احمدزاده" with phone "09121112233" and dismisses it
    Then admin proves UI contains "پیشخوان فروش بیدار" after reload with clean console and network
