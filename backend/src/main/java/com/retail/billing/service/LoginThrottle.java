package com.retail.billing.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Blocks a client IP + email pair after repeated failed logins.
 * Keyed on both so an attacker cannot lock a real user out from another address.
 * shortcut: in-memory, per instance; move to Redis or the database when running several instances.
 */
@Component
public class LoginThrottle {
    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private record Failures(int count, Instant since) {}

    private final Map<String, Failures> failures = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginThrottle() { this(Clock.systemUTC()); }

    LoginThrottle(Clock clock) { this.clock = clock; }

    public boolean blocked(String key) {
        Failures f = failures.get(key);
        return f != null && f.count() >= MAX_FAILURES && !expired(f);
    }

    public void failed(String key) {
        if (failures.size() > 10_000) failures.values().removeIf(this::expired); // bound memory
        failures.compute(key, (k, f) -> f == null || expired(f)
                ? new Failures(1, clock.instant()) : new Failures(f.count() + 1, f.since()));
    }

    public void succeeded(String key) { failures.remove(key); }

    private boolean expired(Failures f) { return f.since().plus(WINDOW).isBefore(clock.instant()); }
}
