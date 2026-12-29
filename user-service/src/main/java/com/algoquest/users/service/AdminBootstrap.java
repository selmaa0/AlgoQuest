package com.algoquest.users.service;

import com.algoquest.users.web.UserDtos.RegisterRequest;
import jakarta.validation.Validator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AdminBootstrap implements ApplicationRunner {
    private final UserService users;
    private final Validator validator;

    @Value("${app.bootstrap-admin.email:}") private String email;
    @Value("${app.bootstrap-admin.password:}") private String password;
    @Value("${app.bootstrap-admin.username:admin}") private String username;

    public AdminBootstrap(UserService users, Validator validator) {
        this.users = users;
        this.validator = validator;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() && password.isBlank()) return;
        RegisterRequest request = new RegisterRequest(email, username, password);
        if (!validator.validate(request).isEmpty()) {
            throw new IllegalStateException("Invalid bootstrap admin configuration");
        }
        users.bootstrapAdmin(request);
    }
}
