package com.algoquest.challenge_service.entity;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ChallengeRepository extends JpaRepository<Challenge, Long> {
    List<Challenge> findByTheme(String theme);
    List<Challenge> findByDifficulty(String difficulty);
    List<Challenge> findByThemeAndDifficulty(String theme, String difficulty);
}
