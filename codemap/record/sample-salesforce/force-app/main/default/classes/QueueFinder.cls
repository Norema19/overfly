/** Finds the queue that looks after a region. */
public with sharing class QueueFinder {
    public static Id forRegion(String region) {
        List<Group> found = [SELECT Id FROM Group WHERE Type = 'Queue' AND Name = :region LIMIT 1];
        return found.isEmpty() ? UserInfo.getUserId() : found[0].Id;
    }
}
