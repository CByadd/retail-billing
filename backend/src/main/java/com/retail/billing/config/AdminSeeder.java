package com.retail.billing.config;

import com.retail.billing.domain.Enums.Role;
import com.retail.billing.domain.Repositories.UserRepository;
import com.retail.billing.domain.User;
import java.security.SecureRandom;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Creates the first admin when the users table is empty. */
@Configuration
public class AdminSeeder {
    private static final Logger log = LoggerFactory.getLogger(AdminSeeder.class);

    @Bean
    ApplicationRunner seedAdmin(UserRepository users, PasswordEncoder encoder, AppProperties props) {
        return args -> {
            if (users.count() > 0) return;
            String password = props.admin().password();
            if (password == null || password.isBlank()) {
                byte[] b = new byte[9];
                new SecureRandom().nextBytes(b);
                password = HexFormat.of().formatHex(b);
                log.warn("Created admin {} with generated password: {}  (set ADMIN_PASSWORD to choose one)",
                        props.admin().email(), password);
            }
            users.save(new User(props.admin().email(), encoder.encode(password), "Administrator", Role.ADMIN));
        };
    }
}
