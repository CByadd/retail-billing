package com.retail.billing.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Configuration
public class WebConfig {

    /** Client-side routes of the React app; the built app is served from classpath:/static. */
    @Controller
    static class SpaController {
        @GetMapping({"/", "/login", "/dashboard", "/explore", "/categories", "/items", "/users", "/orders"})
        String index() {
            return "forward:/index.html";
        }
    }
}
