package com.retail.billing.web;

import com.retail.billing.config.AppProperties;
import com.retail.billing.domain.Repositories.UserRepository;
import com.retail.billing.domain.User;
import com.retail.billing.web.Dtos.LoginRequest;
import com.retail.billing.web.Dtos.LoginResponse;
import com.retail.billing.web.Dtos.UserResponse;
import com.retail.billing.service.LoginThrottle;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtEncoder jwtEncoder;
    private final AppProperties props;
    private final LoginThrottle throttle;
    private final String dummyHash;

    public AuthController(UserRepository users, PasswordEncoder encoder, JwtEncoder jwtEncoder, AppProperties props,
                          LoginThrottle throttle) {
        this.users = users;
        this.throttle = throttle;
        this.encoder = encoder;
        this.jwtEncoder = jwtEncoder;
        this.props = props;
        this.dummyHash = encoder.encode("timing-equaliser");
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
        String key = http.getRemoteAddr() + "|" + req.email().strip().toLowerCase();
        if (throttle.blocked(key))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many failed attempts. Try again in 15 minutes");
        User user = users.findByEmailIgnoreCase(req.email().strip()).orElse(null);
        // Hash even for unknown emails so response time does not reveal which accounts exist.
        boolean ok = encoder.matches(req.password(), user != null ? user.getPassword() : dummyHash);
        if (user == null || !ok) {
            throttle.failed(key);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        throttle.succeeded(key);

        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(user.getEmail())
                .issuedAt(now)
                .expiresAt(now.plus(props.jwt().ttl()))
                .claim("role", user.getRole().name())
                .claim("name", user.getName())
                .build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
        return new LoginResponse(token, user.getName(), user.getEmail(), user.getRole());
    }

    /** Lets the client validate a stored token and refresh the profile. */
    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal Jwt jwt) {
        return users.findByEmailIgnoreCase(jwt.getSubject()).map(UserResponse::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account no longer exists"));
    }
}
