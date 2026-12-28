/** Hands every saved case to its handler. */
trigger CaseTrigger on Case (before insert, before update, after update) {
    CaseHandler handler = new CaseHandler();
    if (Trigger.isBefore) {
        handler.checkOwner(Trigger.new);
    } else {
        handler.keepHistory(Trigger.new, Trigger.oldMap);
    }
}
