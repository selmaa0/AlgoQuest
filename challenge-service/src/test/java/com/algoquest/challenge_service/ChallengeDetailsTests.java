package com.algoquest.challenge_service;

import com.algoquest.challenge_service.entity.Challenge;
import com.algoquest.challenge_service.entity.ChallengeRepository;
import com.algoquest.challenge_service.service.UserServiceClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class ChallengeDetailsTests {
    @MockitoBean private UserServiceClient users;

    @Autowired private WebApplicationContext context;
    @Autowired private ChallengeRepository repository;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void createsAndUpdatesExamplesAndConstraints() throws Exception {
        mvc.perform(post("/api/challenges")
                .header("Authorization", "Bearer test-admin")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"title":"Factorielle test","description":"Calculer n!","theme":"RECURSIVITE",
                     "difficulty":"FACILE","points":10,"examples":"n=5 donne 120","constraints":"n <= 12"}
                    """))
            .andExpect(status().isCreated())
            .andExpect(content().string(containsString("n=5 donne 120")))
            .andExpect(content().string(containsString("n <= 12")));

        Challenge challenge = new Challenge();
        challenge.setTitle("Challenge à modifier");
        challenge = repository.saveAndFlush(challenge);
        Long id = challenge.getId();

        mvc.perform(put("/api/challenges/{id}", id)
                .header("Authorization", "Bearer test-admin")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"title":"Updated","description":"Calculer n!","theme":"RECURSIVITE",
                     "difficulty":"FACILE","points":10,"examples":"n=3 donne 6","constraints":"n <= 10"}
                    """))
            .andExpect(status().isOk());
        mvc.perform(get("/api/challenges/{id}", id))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("n=3 donne 6")))
            .andExpect(content().string(containsString("n <= 10")));
    }

    @Test
    void rejectsOversizedDetails() throws Exception {
        for (String field : new String[]{"examples", "constraints"}) {
            String body = """
                {"title":"Test","points":10,"%s":"%s"}
                """.formatted(field, "x".repeat(2001));
            mvc.perform(post("/api/challenges")
                    .header("Authorization", "Bearer test-admin")
                    .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        }
    }
}
