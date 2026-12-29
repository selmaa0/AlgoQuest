package com.algoquest.challenge_service.web;

import com.algoquest.challenge_service.entity.Challenge;
import com.algoquest.challenge_service.service.ChallengeService;
import com.algoquest.challenge_service.service.UserServiceClient;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/challenges")
public class ChallengeController {
    private final ChallengeService service;
    private final UserServiceClient users;

    public ChallengeController(ChallengeService service, UserServiceClient users) {
        this.service = service;
        this.users = users;
    }

    @GetMapping
    public List<Challenge> list(@RequestParam(required = false) String theme,
                                @RequestParam(required = false) String difficulty) {
        return service.findAll(theme, difficulty);
    }

    @GetMapping("/{id}")
    public Challenge get(@PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Challenge create(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
                            @Valid @RequestBody Challenge challenge) {
        users.requireAdmin(authorization);
        return service.create(challenge);
    }

    @PutMapping("/{id}")
    public Challenge update(@PathVariable Long id,
                            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
                            @Valid @RequestBody Challenge challenge) {
        users.requireAdmin(authorization);
        return service.update(id, challenge);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id,
                       @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        users.requireAdmin(authorization);
        service.delete(id);
    }
}
