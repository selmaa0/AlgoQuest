package com.algoquest.users.service;

import com.algoquest.users.entity.*;
import com.algoquest.users.web.UserDtos.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService {
    private final UserRepository repository;
    private final PasswordEncoder passwords;
    private final String dummyHash;

    public UserService(UserRepository repository, PasswordEncoder passwords) {
        this.repository = repository;
        this.passwords = passwords;
        this.dummyHash = passwords.encode("unused-dummy-password");
    }

    @Transactional
    public UserView register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        checkPasswordLength(request.password());
        if (repository.findByEmail(email).isPresent() || repository.findByUsername(request.username()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email ou nom d’utilisateur déjà utilisé");
        }
        User user = new User();
        user.setEmail(email);
        user.setUsername(request.username());
        user.setPasswordHash(passwords.encode(request.password()));
        user.setRole(Role.PLAYER);
        return UserView.from(repository.saveAndFlush(user));
    }

    @Transactional(readOnly = true)
    public User authenticate(LoginRequest request) {
        User user = repository.findByEmail(normalizeEmail(request.email())).orElse(null);
        boolean matches = request.password().getBytes(StandardCharsets.UTF_8).length <= 72
            && passwords.matches(request.password(), user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !matches) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Identifiants invalides");
        }
        return user;
    }

    @Transactional(readOnly = true)
    public UserView profile(Long id) { return UserView.from(findUser(id)); }

    @Transactional(readOnly = true)
    public List<DisplayName> displayNames(List<Long> ids) {
        if (ids == null || ids.size() > 50 || ids.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiants invalides");
        }
        return repository.findAllById(ids).stream().map(user -> new DisplayName(user.getId(), user.getUsername())).toList();
    }

    @Transactional(readOnly = true)
    public UserPage listUsersAs(Long actorId, int page, int size) {
        requireAdmin(actorId);
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pagination invalide");
        }
        Page<User> users = repository.findAll(PageRequest.of(page, size, Sort.by("id")));
        return new UserPage(users.stream().map(UserView::from).toList(), page, size,
            users.getTotalElements(), users.getTotalPages());
    }

    @Transactional
    public UserView updateProfile(Long id, ProfileRequest request) {
        User user = findUser(id);
        repository.findByUsername(request.username()).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Nom d’utilisateur déjà utilisé");
            }
        });
        user.setUsername(request.username());
        user.setAvatarUrl(request.avatarUrl());
        return UserView.from(repository.save(user));
    }

    @Transactional
    public UserView changeRole(Long id, Role role) {
        User user = findUser(id);
        user.setRole(role);
        return UserView.from(repository.save(user));
    }

    @Transactional
    public UserView changeRoleAs(Long actorId, Long id, Role role) {
        requireAdmin(actorId);
        return changeRole(id, role);
    }

    @Transactional
    public void bootstrapAdmin(RegisterRequest request) {
        User existing = repository.findByEmail(normalizeEmail(request.email())).orElse(null);
        if (existing != null) {
            if (existing.getRole() != Role.ADMIN) {
                throw new IllegalStateException("Bootstrap admin email already belongs to a player");
            }
            return;
        }
        UserView created = register(request);
        changeRole(created.id(), Role.ADMIN);
    }

    private User findUser(Long id) {
        return repository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }

    private void requireAdmin(Long id) {
        if (findUser(id).getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rôle administrateur requis");
        }
    }

    private String normalizeEmail(String email) { return email.trim().toLowerCase(Locale.ROOT); }

    private void checkPasswordLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mot de passe trop long en UTF-8");
        }
    }
}
