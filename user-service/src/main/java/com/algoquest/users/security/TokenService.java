package com.algoquest.users.security;

import com.algoquest.users.entity.User;
import com.algoquest.users.web.UserDtos.AuthResponse;
import java.time.Instant;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
public class TokenService {
    private static final long LIFETIME_SECONDS = 3600;
    private final JwtEncoder encoder;

    public TokenService(JwtEncoder encoder) { this.encoder = encoder; }

    public AuthResponse issue(User user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer(SecurityConfig.ISSUER).subject(user.getId().toString())
            .issuedAt(now).expiresAt(now.plusSeconds(LIFETIME_SECONDS))
            .claim("role", user.getRole().name()).build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new AuthResponse(token, "Bearer", LIFETIME_SECONDS);
    }
}
