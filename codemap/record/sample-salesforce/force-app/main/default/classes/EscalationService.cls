/** Finds out who is on duty and sends them a page. */
public with sharing class EscalationService {
    public class Ask {
        @InvocableVariable(required=true)
        public Id caseId;
        @InvocableVariable
        public String reason;
    }

    @InvocableMethod(label='Page the person on duty' description='Sends a page to whoever is on duty now')
    public static List<String> page(List<Ask> asks) {
        List<String> answers = new List<String>();
        for (Ask ask : asks) {
            answers.add(send(ask.caseId, ask.reason));
        }
        return answers;
    }

    private static String send(Id caseId, String reason) {
        HttpRequest request = new HttpRequest();
        request.setEndpoint('callout:Pager/v1/pages');
        request.setMethod('POST');
        request.setBody(JSON.serialize(new Map<String, String>{ 'case' => caseId, 'reason' => reason }));
        return new Http().send(request).getBody();
    }
}
