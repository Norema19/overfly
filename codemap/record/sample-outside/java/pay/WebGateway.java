package pay;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public class WebGateway implements Gateway {
    private final HttpClient client = HttpClient.newHttpClient();

    @Override
    public String charge(String card, double amount) {
        try {
            HttpRequest ask = HttpRequest.newBuilder(URI.create("http://127.0.0.1:9/charge")).build();
            HttpResponse<String> answer = client.send(ask, HttpResponse.BodyHandlers.ofString());
            return answer.statusCode() == 200 ? answer.body() : "refused";
        } catch (Exception e) {
            throw new IllegalStateException("no gateway", e);
        }
    }
}
