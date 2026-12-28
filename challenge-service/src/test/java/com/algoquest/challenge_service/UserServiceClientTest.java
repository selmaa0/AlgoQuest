package com.algoquest.challenge_service;

import com.algoquest.challenge_service.service.UserServiceClient;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class UserServiceClientTest {
    @ParameterizedTest
    @CsvSource({"200,ADMIN,200","200,PLAYER,403","401,unused,401","500,unused,503"})
    void checksTheCurrentProfile(int upstream, String role, int expected) throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/users/me", exchange -> {
            try (exchange) {
                boolean correct = "GET".equals(exchange.getRequestMethod())
                    && "Bearer demo".equals(exchange.getRequestHeaders().getFirst("Authorization"));
                byte[] body = ("{\"role\":\"" + role + "\"}").getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(correct ? upstream : 400, body.length);
                exchange.getResponseBody().write(body);
            }
        });
        server.start();
        try {
            var client = new UserServiceClient("http://127.0.0.1:" + server.getAddress().getPort());
            if (expected == 200) client.requireAdmin("Bearer demo");
            else assertEquals(expected, assertThrows(ResponseStatusException.class,
                () -> client.requireAdmin("Bearer demo")).getStatusCode().value());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void requiresBearerCredentials() {
        var client = new UserServiceClient("http://localhost:8081");
        assertEquals(401, assertThrows(ResponseStatusException.class,
            () -> client.requireAdmin(null)).getStatusCode().value());
    }
}
