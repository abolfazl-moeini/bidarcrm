@planned @wave-4 @mobile @expo-lida
Feature: Mobile PWA Optimization and Online/Offline Expo Lead Capture Sync ("لیدا")

  @scenario-59 @scenario-69
  Scenario: Expo promoter syncs online/offline visitor leads via QR/API without creating duplicate contacts
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When an expo lead sync payload (visitor name, mobile, company, business card photo, promoter ID) is submitted twice for the same mobile number
    Then the first sync creates the contact/deal attributed to the promoter and the second sync appends a note to the existing contact without creating a duplicate record after reload with clean console and network
