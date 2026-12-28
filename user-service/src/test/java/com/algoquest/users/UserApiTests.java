package com.algoquest.users;

import com.algoquest.users.entity.Role;
import com.algoquest.users.service.UserService;
import com.algoquest.users.web.UserDtos.RegisterRequest;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class UserApiTests {
    private static final Pattern TOKEN = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]+)\"");
    @Autowired private WebApplicationContext context;
    @Autowired private UserService users;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void registersLogsInAndUpdatesProfile() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"player@example.com","username":"player_one","password":"password123"}
                    """))
            .andExpect(status().isCreated())
            .andExpect(content().string(containsString("PLAYER")))
            .andExpect(content().string(not(containsString("password"))));

        String token = login("player@example.com", "password123");
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("player_one")));
        mvc.perform(put("/api/users/me").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"username":"player_two","avatarUrl":"https://example.com/avatar.png"}
                    """))
            .andExpect(status().isOk());
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("player_two")))
            .andExpect(content().string(containsString("avatar.png")));
    }

    @Test
    void rejectsInvalidCredentialsAndDuplicateRegistration() throws Exception {
        String registration = """
            {"email":"duplicate@example.com","username":"duplicate","password":"password123"}
            """;
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(registration))
            .andExpect(status().isCreated());
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(registration))
            .andExpect(status().isConflict());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"duplicate@example.com","password":"incorrect"}
                    """))
            .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer invalid"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void onlyAdminsCanChangeRoles() throws Exception {
        var player = users.register(new RegisterRequest("role-player@example.com", "role_player", "password123"));
        var admin = users.register(new RegisterRequest("admin@example.com", "test_admin", "password123"));
        users.changeRole(admin.id(), Role.ADMIN);
        String playerToken = login("role-player@example.com", "password123");
        String adminToken = login("admin@example.com", "password123");
        String path = "/api/users/" + player.id() + "/role";
        mvc.perform(get("/api/users").header("Authorization", "Bearer " + playerToken))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/users").param("size", "1").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("totalElements")))
            .andExpect(content().string(not(containsString("passwordHash"))));
        mvc.perform(patch(path).header("Authorization", "Bearer " + playerToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(patch(path).header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("ADMIN")));
        users.changeRole(admin.id(), Role.PLAYER);
        mvc.perform(get("/api/users").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isForbidden());
        mvc.perform(patch(path).header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"PLAYER\"}"))
            .andExpect(status().isForbidden());
    }

    private String login(String email, String password) throws Exception {
        String body = "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password);
        String response = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Matcher matcher = TOKEN.matcher(response);
        assertTrue(matcher.find(), "Login must return a token");
        return matcher.group(1);
    }
}
