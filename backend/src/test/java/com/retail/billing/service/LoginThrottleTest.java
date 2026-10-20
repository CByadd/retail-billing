package com.retail.billing.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class LoginThrottleTest {

    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-01-01T00:00:00Z");
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    @Test
    void blocksAfterMaxFailuresAndUnblocksAfterWindow() {
        var clock = new MutableClock();
        var throttle = new LoginThrottle(clock);
        for (int i = 0; i < LoginThrottle.MAX_FAILURES; i++) {
            assertThat(throttle.blocked("k")).isFalse();
            throttle.failed("k");
        }
        assertThat(throttle.blocked("k")).isTrue();
        assertThat(throttle.blocked("other")).isFalse();

        clock.now = clock.now.plus(LoginThrottle.WINDOW).plusSeconds(1);
        assertThat(throttle.blocked("k")).isFalse();

        throttle.failed("k"); // a new window starts from one failure
        assertThat(throttle.blocked("k")).isFalse();
        throttle.succeeded("k");
    }
}
