package com.retail.billing;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:sample;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.admin.password=admin-pass-123",
        "app.sample-data=true"})
@AutoConfigureMockMvc
class SampleDataTests {

    @Autowired MockMvc mvc;

    @Test
    void sampleCatalogueAndOrdersAreLoaded() throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin@retail.local\",\"password\":\"admin-pass-123\"}"))
                .andReturn().getResponse().getContentAsString();
        String auth = "Bearer " + JsonPath.read(body, "$.token");

        mvc.perform(get("/api/categories").header("Authorization", auth))
                .andExpect(jsonPath("$.length()").value(6));
        mvc.perform(get("/api/items").header("Authorization", auth))
                .andExpect(jsonPath("$.length()").value(29))
                // 60 in stock, 2 sold in Asha's order
                .andExpect(jsonPath("$[?(@.name == 'Toned Milk 1 L')].stock").value(58));
        mvc.perform(get("/api/dashboard").header("Authorization", auth))
                .andExpect(jsonPath("$.todayOrders").value(7))
                .andExpect(jsonPath("$.recentOrders.length()").value(5));
    }
}
