package com.retail.billing.config;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.ZoneId;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app")
public record AppProperties(Jwt jwt, Admin admin, BigDecimal taxRate, ZoneId timeZone,
                            Razorpay razorpay, boolean sampleData) {

    public record Jwt(String secret, Duration ttl) {}

    public record Admin(String email, String password) {}

    public record Razorpay(String keyId, String keySecret, String webhookSecret) {
        public boolean enabled() {
            return keyId != null && !keyId.isBlank() && keySecret != null && !keySecret.isBlank();
        }
    }
}
