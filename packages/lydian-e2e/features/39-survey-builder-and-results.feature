@wave-4 @settings @survey
Feature: Weighted customer survey builder, invitation, and results

  Scenario: Admin builds a weighted survey, invites a contact, and reviews the submitted score
    Given admin logs into BidarCRM headless target "headless_app" as "admin" with password "admin"
    When admin navigates via sidebar to "/settings"
    And admin creates an active weighted survey
    And admin opens a contact profile and creates an invitation for the survey
    And the invited customer submits the public survey
    Then the contact profile and aggregated survey results show the response after reload
