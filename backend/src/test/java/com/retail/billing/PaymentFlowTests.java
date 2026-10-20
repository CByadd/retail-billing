package com.retail.billing;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import com.retail.billing.service.RazorpayGateway;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

/** UPI flow with Razorpay's HTTP call stubbed; signature checks and stock handling are real. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:payments;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.admin.password=admin-pass-123",
        "app.razorpay.key-id=rzp_test_key",
        "app.razorpay.key-secret=secret",
        "app.razorpay.webhook-secret=whsec"})
@AutoConfigureMockMvc
class PaymentFlowTests {

    @Autowired MockMvc mvc;
    @MockitoSpyBean RazorpayGateway razorpay;

    static String hmac(String secret, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void upiPaymentLifecycle() throws Exception {
        doReturn("order_1", "order_2", "order_3").when(razorpay).createOrder(any(), any());
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin@retail.local\",\"password\":\"admin-pass-123\"}"))
                .andReturn().getResponse().getContentAsString();
        String auth = "Bearer " + JsonPath.read(body, "$.token");

        String cat = mvc.perform(multipart("/api/categories").header("Authorization", auth)
                .param("name", "Dairy").param("bgColor", "#43a047")).andReturn().getResponse().getContentAsString();
        String item = mvc.perform(multipart("/api/items").header("Authorization", auth).param("name", "Milk")
                        .param("price", "50").param("stock", "5").param("categoryId", JsonPath.read(cat, "$.id").toString()))
                .andReturn().getResponse().getContentAsString();
        int itemId = JsonPath.read(item, "$.id");
        String upiOrder = "{\"customerName\":\"Ravi\",\"phone\":\"9000000000\",\"paymentMethod\":\"UPI\","
                + "\"items\":[{\"itemId\":%d,\"quantity\":2}]}".formatted(itemId);

        // 1. Cancelled payment returns stock
        int first = placeUpi(auth, upiOrder, "order_1");
        stock(auth, 3);
        mvc.perform(post("/api/orders/" + first + "/cancel").header("Authorization", auth)).andExpect(status().isNoContent());
        stock(auth, 5);
        mvc.perform(get("/api/orders/" + first).header("Authorization", auth)).andExpect(jsonPath("$.status").value("FAILED"));

        // 2. Checkout confirmation: forged signature changes nothing, real one completes
        int second = placeUpi(auth, upiOrder, "order_2");
        mvc.perform(post("/api/orders/" + second + "/payment").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                        .content(payment("order_2", "pay_2", "forged")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/orders/" + second + "/payment").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                        .content(payment("order_2", "pay_2", hmac("secret", "order_2|pay_2"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.razorpayPaymentId").value("pay_2"));
        stock(auth, 3);

        // 3. Webhook completes an order the cashier cancelled; stock is taken again
        int third = placeUpi(auth, upiOrder, "order_3");
        mvc.perform(post("/api/orders/" + third + "/cancel").header("Authorization", auth));
        stock(auth, 3);
        String event = "{\"event\":\"order.paid\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"pay_3\",\"order_id\":\"order_3\"}}}}";
        mvc.perform(post("/api/webhooks/razorpay").contentType(MediaType.APPLICATION_JSON).content(event)
                .header("X-Razorpay-Signature", "bad")).andExpect(status().isBadRequest());
        for (int i = 0; i < 2; i++) // delivered twice: must be idempotent
            mvc.perform(post("/api/webhooks/razorpay").contentType(MediaType.APPLICATION_JSON).content(event)
                    .header("X-Razorpay-Signature", hmac("whsec", event))).andExpect(status().isOk());
        mvc.perform(get("/api/orders/" + third).header("Authorization", auth))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.razorpayPaymentId").value("pay_3"));
        stock(auth, 1);
    }

    int placeUpi(String auth, String order, String expectedRazorpayId) throws Exception {
        String res = mvc.perform(post("/api/orders").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON).content(order))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.razorpayOrderId").value(expectedRazorpayId))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(res, "$.id");
    }

    void stock(String auth, int expected) throws Exception {
        mvc.perform(get("/api/items").header("Authorization", auth)).andExpect(jsonPath("$[0].stock").value(expected));
    }

    static String payment(String orderId, String paymentId, String signature) {
        return "{\"razorpayOrderId\":\"%s\",\"razorpayPaymentId\":\"%s\",\"razorpaySignature\":\"%s\"}"
                .formatted(orderId, paymentId, signature);
    }
}
