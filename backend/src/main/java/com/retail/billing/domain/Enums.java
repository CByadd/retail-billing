package com.retail.billing.domain;

public final class Enums {
    private Enums() {}

    public enum Role { ADMIN, USER }

    public enum PaymentMethod { CASH, UPI }

    public enum OrderStatus { PENDING, COMPLETED, FAILED }
}
