package com.retail.billing.web;

import com.retail.billing.service.OrderService;
import com.retail.billing.service.RazorpayGateway;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Razorpay server-to-server callback: completes UPI orders even if the cashier's browser closed. */
@RestController
public class WebhookController {
    private final RazorpayGateway razorpay;
    private final OrderService orderService;
    private final ObjectMapper json;

    public WebhookController(RazorpayGateway razorpay, OrderService orderService, ObjectMapper json) {
        this.razorpay = razorpay;
        this.orderService = orderService;
        this.json = json;
    }

    @PostMapping("/api/webhooks/razorpay")
    public void razorpay(@RequestBody String body, @RequestHeader(name = "X-Razorpay-Signature", required = false) String signature) {
        // Signature is over the exact raw bytes, so verify before parsing.
        if (!razorpay.verifyWebhook(body, signature))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid signature");
        JsonNode root = json.readTree(body);
        String event = root.path("event").asString();
        if (event.equals("order.paid") || event.equals("payment.captured")) {
            JsonNode payment = root.path("payload").path("payment").path("entity");
            orderService.paidByWebhook(payment.path("order_id").asString(), payment.path("id").asString());
        }
    }
}
