/** What happens to a case when it is saved, apart from the flows. */
public with sharing class CaseHandler {
    /** A case without an owner goes to the queue of its region. */
    public void checkOwner(List<Case> cases) {
        for (Case one : cases) {
            if (one.OwnerId == null) {
                one.OwnerId = QueueFinder.forRegion(one.Region__c);
            }
        }
    }

    /** Writes down each change of status, and tells other systems about it. */
    public void keepHistory(List<Case> cases, Map<Id, Case> before) {
        List<Case_History__c> rows = new List<Case_History__c>();
        for (Case one : cases) {
            if (one.Status != before.get(one.Id).Status) {
                rows.add(new Case_History__c(Case__c = one.Id, Status__c = one.Status));
            }
        }
        if (!rows.isEmpty()) {
            insert rows;
            EventBus.publish(new Case_Changed__e(Count__c = rows.size()));
        }
    }
}
