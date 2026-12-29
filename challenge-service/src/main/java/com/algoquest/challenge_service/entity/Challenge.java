package com.algoquest.challenge_service.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Size;
import lombok.*;

@Entity
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class Challenge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;

    @Column(length = 2000)
    private String description;

    @Size(max = 2000)
    @Column(length = 2000)
    private String examples;

    @Size(max = 2000)
    @Column(name = "exercise_constraints", length = 2000)
    private String constraints;

    private String theme;
    private String difficulty; 
    private int points;
}
