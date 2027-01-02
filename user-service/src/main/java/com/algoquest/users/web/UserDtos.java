package com.algoquest.users.web;

import com.algoquest.users.entity.Role;
import com.algoquest.users.entity.User;
import jakarta.validation.constraints.*;
import java.util.List;

public final class UserDtos {
    private UserDtos() {}
    public record DisplayName(Long id, String username) {}

    public record RegisterRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Pattern(regexp = "[a-zA-Z0-9_]{3,50}") String username,
        @NotBlank @Size(min = 8, max = 72) String password
    ) {}

    public record LoginRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(max = 72) String password
    ) {}

    public record ProfileRequest(
        @NotBlank @Pattern(regexp = "[a-zA-Z0-9_]{3,50}") String username,
        @Size(max = 500) String avatarUrl
    ) {}

    public record RoleRequest(@NotNull Role role) {}

    public record UserView(Long id, String email, String username, String avatarUrl, Role role) {
        public static UserView from(User user) {
            return new UserView(user.getId(), user.getEmail(), user.getUsername(), user.getAvatarUrl(), user.getRole());
        }
    }

    public record AuthResponse(String accessToken, String tokenType, long expiresIn) {}

    public record UserPage(List<UserView> items, int page, int size, long totalElements, int totalPages) {}
}
