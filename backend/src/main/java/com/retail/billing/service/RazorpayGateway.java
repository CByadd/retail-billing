package com.retail.billing.service;

import com.retail.billing.config.AppProperties;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/** Minimal Razorpay Orders API client (UPI / cards via Razorpay Checkout). */
@Service
public class RazorpayGateway {
    private final AppProperties.Razorpay config;
    private final RestClient http;

    public RazorpayGateway(AppProperties props) {
        this.config = props.razorpay();
        this.http = RestClient.builder().baseUrl("https://api.razorpay.com/v1")
                .defaultHeaders(h -> { if (config.enabled()) h.setBasicAuth(config.keyId(), config.keySecret()); })
                .build();
    }

    public boolean enabled() { return config.enabled(); }

    public String keyId() { return config.keyId(); }

    /** Creates a Razorpay order and returns its id. */
    public String createOrder(BigDecimal amountInRupees, String receipt) {
        if (!enabled()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "UPI payments are not configured");
        long paise = amountInRupees.movePointRight(2).longValueExact();
        try {
            Map<?, ?> res = http.post().uri("/orders")
                    .body(Map.of("amount", paise, "currency", "INR", "receipt", receipt))
                    .retrieve().body(Map.class);
            return (String) res.get("id");
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Payment provider unavailable", e);
        }
    }

    /** Checkout signature = HMAC_SHA256(orderId + "|" + paymentId, keySecret), hex encoded. */
    public boolean verifySignature(String orderId, String paymentId, String signature) {
        return enabled() && signature != null && verify(config.keySecret(), orderId, paymentId, signature);
    }

    /** Webhook signature = HMAC_SHA256(raw request body, webhookSecret), hex encoded. */
    public boolean verifyWebhook(String body, String signature) {
        String secret = config.webhookSecret();
        return secret != null && !secret.isBlank() && signature != null && hmacMatches(secret, body, signature);
    }

    static boolean verify(String secret, String orderId, String paymentId, String signature) {
        return hmacMatches(secret, orderId + "|" + paymentId, signature);
    }

    static boolean hmacMatches(String secret, String data, String signature) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(HexFormat.of().formatHex(expected).getBytes(StandardCharsets.UTF_8),
                    signature.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
