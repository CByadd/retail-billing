package com.retail.billing.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class RazorpayGatewayTest {
    // printf 'order_1|pay_1' | openssl dgst -sha256 -hmac secret
    static final String GOOD = "52115a0d3400de9e86aade1f1b6eba9e8974604f4e267a9e9a16633a4c8dd2cb";

    @Test
    void verifiesCheckoutSignature() {
        assertThat(RazorpayGateway.verify("secret", "order_1", "pay_1", GOOD)).isTrue();
        assertThat(RazorpayGateway.verify("secret", "order_1", "pay_2", GOOD)).isFalse();
        assertThat(RazorpayGateway.verify("other", "order_1", "pay_1", GOOD)).isFalse();
    }
}
