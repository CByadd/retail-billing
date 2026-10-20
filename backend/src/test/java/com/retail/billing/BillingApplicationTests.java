package com.retail.billing;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.admin.password=admin-pass-123",
        "app.tax-rate=0.01"})
@AutoConfigureMockMvc
class BillingApplicationTests {

    @Autowired MockMvc mvc;

    String login(String email, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.token");
    }

    @Test
    void fullBillingFlow() throws Exception {
        mvc.perform(get("/api/items")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin@retail.local\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized());

        String admin = login("admin@retail.local", "admin-pass-123");

        // Category with image, then item
        var png = new MockMultipartFile("image", "x.png", "image/png", new byte[]{(byte) 0x89, 'P', 'N', 'G'});
        String cat = mvc.perform(multipart("/api/categories").file(png).header("Authorization", admin)
                        .param("name", "Drinks").param("bgColor", "#1e88e5"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer catId = JsonPath.read(cat, "$.id");
        String imageUrl = JsonPath.read(cat, "$.imageUrl");
        mvc.perform(get(imageUrl)).andExpect(status().isOk());

        mvc.perform(multipart("/api/categories").header("Authorization", admin)
                        .param("name", "Bad").param("bgColor", "red"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("bgColor must be a hex colour like #1e88e5"));

        String item = mvc.perform(multipart("/api/items").header("Authorization", admin)
                        .param("name", "Cola").param("price", "40.00").param("stock", "10").param("categoryId", catId.toString()))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer itemId = JsonPath.read(item, "$.id");

        mvc.perform(get("/api/categories").header("Authorization", admin))
                .andExpect(jsonPath("$[0].itemCount").value(1));

        // Edit category: rename, keep image; renaming onto an existing name conflicts
        mvc.perform(multipart(org.springframework.http.HttpMethod.PUT, "/api/categories/" + catId).header("Authorization", admin)
                        .param("name", "Beverages").param("bgColor", "#000000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Beverages"))
                .andExpect(jsonPath("$.imageUrl").value(imageUrl))
                .andExpect(jsonPath("$.itemCount").value(1));
        mvc.perform(multipart("/api/categories").header("Authorization", admin)
                .param("name", "Snacks").param("bgColor", "#ff0000")).andExpect(status().isCreated());
        mvc.perform(multipart(org.springframework.http.HttpMethod.PUT, "/api/categories/" + catId).header("Authorization", admin)
                        .param("name", "snacks").param("bgColor", "#000000"))
                .andExpect(status().isConflict());
        mvc.perform(delete("/api/categories/" + catId).header("Authorization", admin))
                .andExpect(status().isConflict());

        // Cashier (USER role) can bill but not manage
        mvc.perform(post("/api/admin/users").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Cashier\",\"email\":\"cash@retail.local\",\"password\":\"cashier-123\",\"role\":\"USER\"}"))
                .andExpect(status().isCreated());
        String cashier = login("cash@retail.local", "cashier-123");
        mvc.perform(get("/api/admin/users").header("Authorization", cashier)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/items/" + itemId).header("Authorization", cashier)).andExpect(status().isForbidden());

        // Duplicate lines merge; price comes from DB: 3 x 40 = 120, tax 1.20
        mvc.perform(post("/api/orders").header("Authorization", cashier).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customerName\":\"Asha\",\"phone\":\"9876543210\",\"paymentMethod\":\"CASH\","
                                + "\"items\":[{\"itemId\":%d,\"quantity\":2},{\"itemId\":%d,\"quantity\":1}]}"
                                .formatted(itemId, itemId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.subtotal").value(120.00))
                .andExpect(jsonPath("$.tax").value(1.20))
                .andExpect(jsonPath("$.grandTotal").value(121.20))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.createdBy").value("cash@retail.local"));

        // Stock: 10 - 3 = 7 left, so 8 more is refused and nothing is taken
        mvc.perform(post("/api/orders").header("Authorization", cashier).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customerName\":\"Asha\",\"phone\":\"9876543210\",\"paymentMethod\":\"CASH\","
                                + "\"items\":[{\"itemId\":%d,\"quantity\":8}]}".formatted(itemId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Only 7 left of Cola"));
        mvc.perform(get("/api/items").header("Authorization", cashier)).andExpect(jsonPath("$[0].stock").value(7));

        // UPI is rejected when Razorpay keys are not configured
        mvc.perform(post("/api/orders").header("Authorization", cashier).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customerName\":\"Asha\",\"phone\":\"9876543210\",\"paymentMethod\":\"UPI\","
                                + "\"items\":[{\"itemId\":%d,\"quantity\":1}]}".formatted(itemId)))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/api/dashboard").header("Authorization", cashier))
                .andExpect(jsonPath("$.todaySales").value(121.20))
                .andExpect(jsonPath("$.todayOrders").value(1))
                .andExpect(jsonPath("$.recentOrders[0].items[0].name").value("Cola"));

        // Deleting the item keeps order history intact
        mvc.perform(delete("/api/items/" + itemId).header("Authorization", admin)).andExpect(status().isNoContent());
        mvc.perform(get("/api/orders").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].items[0].name").value("Cola"));
    }

    @Test
    void imagesAreStoredInTheDatabase() throws Exception {
        String admin = login("admin@retail.local", "admin-pass-123");
        byte[] big = new byte[2 * 1024 * 1024];
        new java.util.Random(1).nextBytes(big);
        String cat = mvc.perform(multipart("/api/categories").header("Authorization", admin)
                        .file(new MockMultipartFile("image", "big.png", "image/png", big))
                        .param("name", "Images").param("bgColor", "#123456"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String url = JsonPath.read(cat, "$.imageUrl");
        byte[] served = mvc.perform(get(url))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("immutable")))
                .andReturn().getResponse().getContentAsByteArray();
        org.assertj.core.api.Assertions.assertThat(served).isEqualTo(big);

        mvc.perform(get("/uploads/00000000-0000-0000-0000-000000000000.png")).andExpect(status().isNotFound());
        mvc.perform(multipart("/api/categories").header("Authorization", admin)
                        .file(new MockMultipartFile("image", "x.svg", "image/svg+xml", "<svg/>".getBytes()))
                        .param("name", "Svg").param("bgColor", "#123456"))
                .andExpect(status().isBadRequest());

        mvc.perform(delete("/api/categories/" + JsonPath.read(cat, "$.id")).header("Authorization", admin))
                .andExpect(status().isNoContent());
        mvc.perform(get(url)).andExpect(status().isNotFound());
    }

    @Test
    void loginIsThrottledAfterRepeatedFailures() throws Exception {
        String wrong = "{\"email\":\"throttle@retail.local\",\"password\":\"nope\"}";
        for (int i = 0; i < 5; i++)
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(wrong))
                    .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(wrong))
                .andExpect(status().isTooManyRequests());
        // Other accounts from the same address are unaffected
        login("admin@retail.local", "admin-pass-123");
    }

}
