/** The cases that the board on the home page shows. */
public with sharing class CaseBoardController {
    @AuraEnabled(cacheable=true)
    public static List<Case> openCases() {
        return [SELECT Id, CaseNumber, Subject, Priority FROM Case WHERE IsClosed = false ORDER BY CreatedDate LIMIT 50];
    }

    @AuraEnabled
    public static void close(Id caseId, String reason) {
        update new Case(Id = caseId, Status = 'Closed', Close_Reason__c = reason);
    }
}
