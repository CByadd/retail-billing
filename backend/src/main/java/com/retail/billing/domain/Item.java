package com.retail.billing.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "items")
public class Item {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String description;
    private BigDecimal price;
    @ManyToOne(optional = false)
    private Category category;
    private String imageUrl;
    private int stock;
    private String code;
    private Instant createdAt = Instant.now();

    protected Item() {}

    public Item(String name, String description, BigDecimal price, int stock, Category category, String imageUrl) {
        update(name, description, price, stock, category);
        this.imageUrl = imageUrl;
    }

    public void update(String name, String description, BigDecimal price, int stock, Category category) {
        this.name = name;
        this.description = description;
        this.price = price;
        this.stock = stock;
        this.category = category;
    }

    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    /** Barcode / short code; blank is stored as null so the unique index allows many items without one. */
    public void setCode(String code) { this.code = code == null || code.isBlank() ? null : code.strip(); }

    public String getCode() { return code; }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public BigDecimal getPrice() { return price; }
    public Category getCategory() { return category; }
    public String getImageUrl() { return imageUrl; }
    public int getStock() { return stock; }
    public Instant getCreatedAt() { return createdAt; }
}
