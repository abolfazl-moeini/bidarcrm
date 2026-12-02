@wave-4 @mobile @offline @expo-leads
Feature: Offline lead synchronization and idempotent retry

  @scenario-49
  Scenario: A queued lead synced twice creates one CRM lead
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When a queued offline lead is synchronized twice with the same ID
    Then exactly one lead persists for that offline ID after reload with clean console and network
