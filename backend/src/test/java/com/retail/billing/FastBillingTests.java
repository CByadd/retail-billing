package com.retail.billing;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:fast;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.admin.password=admin-pass-123"})
@AutoConfigureMockMvc
class FastBillingTests {

    @Autowired MockMvc mvc;

    @Test
    void walkInOrdersAndItemCodes() throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin@retail.local\",\"password\":\"admin-pass-123\"}"))
                .andReturn().getResponse().getContentAsString();
        String auth = "Bearer " + JsonPath.read(body, "$.token");
        String cat = mvc.perform(multipart("/api/categories").header("Authorization", auth)
                .param("name", "Dairy").param("bgColor", "#188038")).andReturn().getResponse().getContentAsString();
        String catId = JsonPath.read(cat, "$.id").toString();

        String milk = mvc.perform(multipart("/api/items").header("Authorization", auth).param("name", "Milk")
                        .param("price", "54").param("stock", "10").param("code", " 8901234567890 ").param("categoryId", catId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("8901234567890"))
                .andReturn().getResponse().getContentAsString();
        int milkId = JsonPath.read(milk, "$.id");

        // Same code on another item is refused; blank code is fine for any number of items
        mvc.perform(multipart("/api/items").header("Authorization", auth).param("name", "Curd")
                        .param("price", "45").param("stock", "5").param("code", "8901234567890").param("categoryId", catId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Code 8901234567890 is already used by Milk"));
        for (String name : new String[]{"Curd", "Paneer"})
            mvc.perform(multipart("/api/items").header("Authorization", auth).param("name", name)
                            .param("price", "45").param("stock", "5").param("code", "").param("categoryId", catId))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.code").doesNotExist());
        mvc.perform(multipart("/api/items").header("Authorization", auth).param("name", "Bad")
                        .param("price", "1").param("stock", "1").param("code", "a b").param("categoryId", catId))
                .andExpect(status().isBadRequest());
        // Re-saving an item with its own code is allowed
        mvc.perform(multipart(HttpMethod.PUT, "/api/items/" + milkId).header("Authorization", auth).param("name", "Milk 1 L")
                        .param("price", "54").param("stock", "10").param("code", "8901234567890").param("categoryId", catId))
                .andExpect(status().isOk());

        // Walk-in sale: no customer details at all
        mvc.perform(post("/api/orders").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paymentMethod\":\"CASH\",\"items\":[{\"itemId\":%d,\"quantity\":1}]}".formatted(milkId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.customerName").value("Walk-in customer"))
                .andExpect(jsonPath("$.phone").doesNotExist());
        // Phone is still validated when given
        mvc.perform(post("/api/orders").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customerName\":\"Ravi\",\"phone\":\"12\",\"paymentMethod\":\"CASH\",\"items\":[{\"itemId\":%d,\"quantity\":1}]}".formatted(milkId)))
                .andExpect(status().isBadRequest());
    }
}
