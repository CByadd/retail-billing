package com.retail.billing.domain;

import com.retail.billing.domain.Enums.OrderStatus;
import com.retail.billing.domain.Enums.PaymentMethod;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
public class Order {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String orderNumber;
    private String customerName;
    private String phone;
    private BigDecimal subtotal;
    private BigDecimal tax;
    private BigDecimal grandTotal;
    @Enumerated(EnumType.STRING)
    private PaymentMethod paymentMethod;
    @Enumerated(EnumType.STRING)
    private OrderStatus status;
    private String razorpayOrderId;
    private String razorpayPaymentId;
    private String createdBy;
    private Instant createdAt = Instant.now();
    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "order_id", nullable = false)
    private List<OrderItem> items = new ArrayList<>();

    protected Order() {}

    public Order(String orderNumber, String customerName, String phone, List<OrderItem> items,
                 BigDecimal subtotal, BigDecimal tax, PaymentMethod paymentMethod, String createdBy) {
        this.orderNumber = orderNumber;
        this.customerName = customerName;
        this.phone = phone;
        this.items.addAll(items);
        this.subtotal = subtotal;
        this.tax = tax;
        this.grandTotal = subtotal.add(tax);
        this.paymentMethod = paymentMethod;
        this.status = paymentMethod == PaymentMethod.CASH ? OrderStatus.COMPLETED : OrderStatus.PENDING;
        this.createdBy = createdBy;
    }

    public void awaitPayment(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }

    public void paid(String razorpayPaymentId) {
        this.razorpayPaymentId = razorpayPaymentId;
        this.status = OrderStatus.COMPLETED;
    }

    public void failed() { this.status = OrderStatus.FAILED; }

    public Long getId() { return id; }
    public String getOrderNumber() { return orderNumber; }
    public String getCustomerName() { return customerName; }
    public String getPhone() { return phone; }
    public BigDecimal getSubtotal() { return subtotal; }
    public BigDecimal getTax() { return tax; }
    public BigDecimal getGrandTotal() { return grandTotal; }
    public PaymentMethod getPaymentMethod() { return paymentMethod; }
    public OrderStatus getStatus() { return status; }
    public String getRazorpayOrderId() { return razorpayOrderId; }
    public String getRazorpayPaymentId() { return razorpayPaymentId; }
    public String getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public List<OrderItem> getItems() { return items; }
}
