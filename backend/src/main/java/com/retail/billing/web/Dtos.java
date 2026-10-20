package com.retail.billing.web;

import com.retail.billing.domain.Category;
import com.retail.billing.domain.Enums.OrderStatus;
import com.retail.billing.domain.Enums.PaymentMethod;
import com.retail.billing.domain.Enums.Role;
import com.retail.billing.domain.Item;
import com.retail.billing.domain.Order;
import com.retail.billing.domain.OrderItem;
import com.retail.billing.domain.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Page;

public final class Dtos {
    private Dtos() {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record LoginResponse(String token, String name, String email, Role role) {}

    public record CategoryForm(
            @NotBlank @Size(max = 100) String name,
            @Size(max = 500) String description,
            @NotBlank @Pattern(regexp = "#[0-9a-fA-F]{6}", message = "must be a hex colour like #1e88e5") String bgColor) {}

    public record CategoryResponse(Long id, String name, String description, String bgColor, String imageUrl,
                                   long itemCount) {
        static CategoryResponse of(Category c, long itemCount) {
            return new CategoryResponse(c.getId(), c.getName(), c.getDescription(), c.getBgColor(), c.getImageUrl(),
                    itemCount);
        }
    }

    public record ItemForm(
            @NotBlank @Size(max = 100) String name,
            @Size(max = 500) String description,
            @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal price,
            @NotNull @Min(0) @Max(1_000_000) Integer stock,
            @Size(max = 64) @Pattern(regexp = "\\s*[A-Za-z0-9._-]*\\s*", message = "may only contain letters, digits, dot, dash and underscore") String code,
            @NotNull Long categoryId) {}

    public record ItemResponse(Long id, String name, String description, BigDecimal price, int stock, String code,
                               Long categoryId, String categoryName, String imageUrl) {
        static ItemResponse of(Item i) {
            return new ItemResponse(i.getId(), i.getName(), i.getDescription(), i.getPrice(), i.getStock(), i.getCode(),
                    i.getCategory().getId(), i.getCategory().getName(), i.getImageUrl());
        }
    }

    public record UserForm(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotNull Role role) {}

    public record UserResponse(Long id, String name, String email, Role role, Instant createdAt) {
        static UserResponse of(User u) {
            return new UserResponse(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.getCreatedAt());
        }
    }

    public record OrderLine(@NotNull Long itemId, @Min(1) @Max(10_000) int quantity) {}

    public record OrderRequest(
            // Both optional: most counter sales are walk-in customers.
            @Size(max = 100) String customerName,
            @Pattern(regexp = "(\\+?[0-9 -]{7,19})?", message = "must be a valid phone number") String phone,
            @NotEmpty @Size(max = 200) List<@Valid OrderLine> items,
            @NotNull PaymentMethod paymentMethod) {}

    public record PaymentRequest(@NotBlank String razorpayOrderId, @NotBlank String razorpayPaymentId,
                                 @NotBlank String razorpaySignature) {}

    public record OrderItemResponse(Long itemId, String name, BigDecimal price, int quantity) {
        static OrderItemResponse of(OrderItem i) {
            return new OrderItemResponse(i.getItemId(), i.getName(), i.getPrice(), i.getQuantity());
        }
    }

    public record OrderResponse(Long id, String orderNumber, String customerName, String phone,
                                List<OrderItemResponse> items, BigDecimal subtotal, BigDecimal tax,
                                BigDecimal grandTotal, PaymentMethod paymentMethod, OrderStatus status,
                                String razorpayOrderId, String razorpayPaymentId, String createdBy,
                                Instant createdAt) {
        static OrderResponse of(Order o) {
            return new OrderResponse(o.getId(), o.getOrderNumber(), o.getCustomerName(), o.getPhone(),
                    o.getItems().stream().map(OrderItemResponse::of).toList(), o.getSubtotal(), o.getTax(),
                    o.getGrandTotal(), o.getPaymentMethod(), o.getStatus(), o.getRazorpayOrderId(),
                    o.getRazorpayPaymentId(), o.getCreatedBy(), o.getCreatedAt());
        }
    }

    public record PageResponse<T>(List<T> content, int page, int totalPages, long totalElements) {
        static <T> PageResponse<T> of(Page<T> p) {
            return new PageResponse<>(p.getContent(), p.getNumber(), p.getTotalPages(), p.getTotalElements());
        }
    }

    public record DashboardResponse(BigDecimal todaySales, long todayOrders, List<OrderResponse> recentOrders) {}

    public record ConfigResponse(boolean upiEnabled, String razorpayKeyId, BigDecimal taxRate) {}
}
