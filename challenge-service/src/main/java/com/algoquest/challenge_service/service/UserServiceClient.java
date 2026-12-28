package com.algoquest.challenge_service.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Component
public class UserServiceClient {
    private static final Pattern BEARER = Pattern.compile("(?i:Bearer) +[a-zA-Z0-9._~+/=-]+");
    private final RestClient client;

    public UserServiceClient(@Value("${algoquest.user-service-url}") String baseUrl) {
        HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(3));
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public void requireAdmin(String authorization) {
        if (authorization == null || !BEARER.matcher(authorization).matches()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Jeton Bearer requis");
        }

        Profile profile;
        try {
            profile = client.get().uri("/api/users/me")
                .header(HttpHeaders.AUTHORIZATION, authorization)
                .retrieve()
                .onStatus(status -> status.value() != 200, (request, response) -> {
                    switch (response.getStatusCode().value()) {
                        case 401, 404 -> throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
                        case 403 -> throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                        default -> throw unavailable();
                    }
                })
                .body(Profile.class);
        } catch (RestClientException ex) {
            throw unavailable();
        }

        if (profile == null || profile.role() == null || profile.role().isBlank()) {
            throw unavailable();
        }
        if (!"ADMIN".equals(profile.role())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rôle administrateur requis");
        }
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Vérification du rôle indisponible");
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Profile(String role) {}
}
