package com.algoquest.challenge_service;

import com.algoquest.challenge_service.service.UserServiceClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.doThrow;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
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

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class ChallengeControllerTests {

    private static final Pattern ID = Pattern.compile("\\\"id\\\"\\s*:\\s*(\\d+)");

    @Autowired
    private WebApplicationContext context;

    private MockMvc mvc;

    @MockitoBean
    private UserServiceClient users;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void createsReadsUpdatesAndDeletesChallenge() throws Exception {
        long id = createChallenge("Test recursion", "RECURSIVITE", "FACILE");

        mvc.perform(get("/api/challenges/{id}", id))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Test recursion")));

        mvc.perform(put("/api/challenges/{id}", id)
                .header("Authorization", "Bearer test-admin")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Updated challenge", "RECURSIVITE", "MOYEN")))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Updated challenge")));

        mvc.perform(delete("/api/challenges/{id}", id).header("Authorization", "Bearer test-admin"))
            .andExpect(status().isNoContent());
        mvc.perform(get("/api/challenges/{id}", id))
            .andExpect(status().isNotFound());
    }

    @Test
    void rejectsUpdatesAndDeletesForNonAdmins() throws Exception {
        long id = createChallenge("Protected challenge", "TEST_THEME", "FACILE");
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
            .when(users).requireAdmin("Bearer test-player");

        mvc.perform(put("/api/challenges/{id}", id)
                .header("Authorization", "Bearer test-player")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Unauthorized change", "TEST_THEME", "FACILE")))
            .andExpect(status().isForbidden());
        mvc.perform(delete("/api/challenges/{id}", id)
                .header("Authorization", "Bearer test-player"))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/challenges/{id}", id))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Protected challenge")));
    }

    @Test
    void filtersByThemeAndDifficultyTogether() throws Exception {
        createChallenge("Matching test", "TEST_THEME", "FACILE");
        createChallenge("Other difficulty", "TEST_THEME", "MOYEN");
        createChallenge("Other theme", "OTHER_THEME", "FACILE");

        mvc.perform(get("/api/challenges")
                .param("theme", "TEST_THEME")
                .param("difficulty", "FACILE"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Matching test")))
            .andExpect(content().string(not(containsString("Other difficulty"))))
            .andExpect(content().string(not(containsString("Other theme"))));
    }

    private long createChallenge(String title, String theme, String difficulty) throws Exception {
        String response = mvc.perform(post("/api/challenges")
                .header("Authorization", "Bearer test-admin")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(title, theme, difficulty)))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        verify(users, atLeastOnce()).requireAdmin("Bearer test-admin");
        Matcher matcher = ID.matcher(response);
        assertTrue(matcher.find(), "Created challenge should contain an id");
        return Long.parseLong(matcher.group(1));
    }

    private String body(String title, String theme, String difficulty) {
        return """
            {"title":"%s","description":"Test description","theme":"%s","difficulty":"%s","points":10}
            """.formatted(title, theme, difficulty);
    }
}
