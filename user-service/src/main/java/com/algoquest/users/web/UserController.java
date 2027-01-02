package com.algoquest.users.web;

import com.algoquest.users.service.UserService;
import com.algoquest.users.web.UserDtos.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService users;

    public UserController(UserService users) { this.users = users; }

    @GetMapping("/me")
    public UserView me(@AuthenticationPrincipal Jwt jwt) { return users.profile(Long.valueOf(jwt.getSubject())); }

    @PostMapping("/display-names")
    public List<DisplayName> displayNames(@RequestBody List<Long> ids) { return users.displayNames(ids); }

    @GetMapping
    public UserPage list(@AuthenticationPrincipal Jwt jwt,
                         @RequestParam(defaultValue = "0") int page,
                         @RequestParam(defaultValue = "20") int size) {
        return users.listUsersAs(Long.valueOf(jwt.getSubject()), page, size);
    }

    @PutMapping("/me")
    public UserView update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProfileRequest request) {
        return users.updateProfile(Long.valueOf(jwt.getSubject()), request);
    }

    @PatchMapping("/{id}/role")
    public UserView role(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @Valid @RequestBody RoleRequest request) {
        return users.changeRoleAs(Long.valueOf(jwt.getSubject()), id, request.role());
    }
}
