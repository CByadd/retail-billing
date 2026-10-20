package com.retail.billing.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "categories")
public class Category {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String description;
    private String bgColor;
    private String imageUrl;
    private Instant createdAt = Instant.now();

    protected Category() {}

    public Category(String name, String description, String bgColor, String imageUrl) {
        update(name, description, bgColor);
        this.imageUrl = imageUrl;
    }

    public void update(String name, String description, String bgColor) {
        this.name = name;
        this.description = description;
        this.bgColor = bgColor;
    }

    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getBgColor() { return bgColor; }
    public String getImageUrl() { return imageUrl; }
    public Instant getCreatedAt() { return createdAt; }
}
