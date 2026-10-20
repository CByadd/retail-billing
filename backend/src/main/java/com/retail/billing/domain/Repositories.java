package com.retail.billing.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public final class Repositories {
    private Repositories() {}

    public interface UserRepository extends JpaRepository<User, Long> {
        Optional<User> findByEmailIgnoreCase(String email);
        boolean existsByEmailIgnoreCase(String email);
    }

    public interface CategoryRepository extends JpaRepository<Category, Long> {
        Optional<Category> findByNameIgnoreCase(String name);
    }

    public interface ItemRepository extends JpaRepository<Item, Long> {
        boolean existsByCategoryId(Long categoryId);

        Optional<Item> findByCode(String code);

        @Query("select i.category.id, count(i) from Item i group by i.category.id")
        List<Object[]> countPerCategory();

        /** Atomic check-and-decrement; returns 0 when there is not enough stock. */
        @Modifying
        @Query("update Item i set i.stock = i.stock - :qty where i.id = :id and i.stock >= :qty")
        int takeStock(Long id, int qty);

        /** Unconditional adjustment; negative qty takes stock even below zero (payment already captured). */
        @Modifying
        @Query("update Item i set i.stock = i.stock + :qty where i.id = :id")
        int addStock(Long id, int qty);
    }

    public interface OrderRepository extends JpaRepository<Order, Long> {
        Page<Order> findAllByOrderByCreatedAtDesc(Pageable pageable);

        Optional<Order> findByRazorpayOrderId(String razorpayOrderId);

        @Query("select coalesce(sum(o.grandTotal), 0) from Order o where o.status = com.retail.billing.domain.Enums.OrderStatus.COMPLETED and o.createdAt >= :since")
        BigDecimal salesSince(Instant since);

        @Query("select count(o) from Order o where o.status = com.retail.billing.domain.Enums.OrderStatus.COMPLETED and o.createdAt >= :since")
        long countCompletedSince(Instant since);
    }
}
