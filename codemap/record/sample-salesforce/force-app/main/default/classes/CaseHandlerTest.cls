@IsTest
private class CaseHandlerTest {
    @IsTest
    static void givesACaseAnOwner() {
        Case one = new Case(Subject = 'Broken screen');
        insert one;
        Assert.isNotNull([SELECT OwnerId FROM Case WHERE Id = :one.Id].OwnerId);
    }
}
