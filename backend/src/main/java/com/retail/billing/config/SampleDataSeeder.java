package com.retail.billing.config;

import com.retail.billing.domain.Category;
import com.retail.billing.domain.Enums.PaymentMethod;
import com.retail.billing.domain.Item;
import com.retail.billing.domain.Repositories.CategoryRepository;
import com.retail.billing.domain.Repositories.ItemRepository;
import com.retail.billing.service.OrderService;
import com.retail.billing.service.OrderService.Line;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Demo data for trying the app (SAMPLE_DATA=true). Never runs when any category already exists. */
@Configuration
public class SampleDataSeeder {
    private static final Logger log = LoggerFactory.getLogger(SampleDataSeeder.class);

    record SampleItem(String name, String price, int stock) {}

    record SampleCategory(String name, String color, String description, List<SampleItem> items) {}

    record SampleOrder(String customer, String phone, Map<String, Integer> lines) {}

    static final List<SampleCategory> CATALOG = List.of(
            new SampleCategory("Beverages", "#1a73e8", "Cold drinks, juices, tea and coffee", List.of(
                    new SampleItem("Cola 750 ml", "40", 48),
                    new SampleItem("Orange Juice 1 L", "110", 24),
                    new SampleItem("Masala Chai 250 g", "145", 30),
                    new SampleItem("Filter Coffee 200 g", "180", 18),
                    new SampleItem("Mineral Water 1 L", "20", 120))),
            new SampleCategory("Snacks", "#e8710a", "Chips, namkeen, biscuits and chocolates", List.of(
                    new SampleItem("Salted Potato Chips 52 g", "20", 80),
                    new SampleItem("Masala Peanuts 200 g", "60", 35),
                    new SampleItem("Butter Cookies 200 g", "45", 40),
                    new SampleItem("Aloo Bhujia 400 g", "95", 22),
                    new SampleItem("Dark Chocolate 100 g", "120", 3))),
            new SampleCategory("Dairy", "#188038", "Milk, curd, paneer and cheese", List.of(
                    new SampleItem("Toned Milk 1 L", "54", 60),
                    new SampleItem("Fresh Curd 400 g", "45", 25),
                    new SampleItem("Paneer 200 g", "90", 15),
                    new SampleItem("Salted Butter 100 g", "58", 20),
                    new SampleItem("Cheese Slices 200 g", "140", 0))),
            new SampleCategory("Bakery", "#9334e6", "Breads, buns and baked treats", List.of(
                    new SampleItem("Whole Wheat Bread 400 g", "50", 20),
                    new SampleItem("Multigrain Bread 400 g", "60", 12),
                    new SampleItem("Milk Rusk 300 g", "55", 30),
                    new SampleItem("Chocolate Muffin", "35", 16),
                    new SampleItem("Pav (6 pcs)", "30", 4))),
            new SampleCategory("Staples", "#c5221f", "Rice, dal, atta, sugar and oil", List.of(
                    new SampleItem("Basmati Rice 1 kg", "160", 40),
                    new SampleItem("Toor Dal 1 kg", "170", 35),
                    new SampleItem("Whole Wheat Atta 5 kg", "260", 25),
                    new SampleItem("Sugar 1 kg", "48", 50),
                    new SampleItem("Sunflower Oil 1 L", "155", 28))),
            new SampleCategory("Personal Care", "#d01884", "Soap, shampoo and oral care", List.of(
                    new SampleItem("Neem Soap 125 g", "40", 45),
                    new SampleItem("Herbal Shampoo 180 ml", "150", 18),
                    new SampleItem("Toothpaste 150 g", "95", 30),
                    new SampleItem("Hand Wash 200 ml", "99", 22))));

    static final List<SampleOrder> ORDERS = List.of(
            new SampleOrder("Asha Verma", "9000000101", Map.of("Toned Milk 1 L", 2, "Whole Wheat Bread 400 g", 1, "Fresh Curd 400 g", 1)),
            new SampleOrder("Rahul Nair", "9000000102", Map.of("Basmati Rice 1 kg", 2, "Toor Dal 1 kg", 1, "Sunflower Oil 1 L", 1)),
            new SampleOrder("Priya Sharma", "9000000103", Map.of("Cola 750 ml", 3, "Salted Potato Chips 52 g", 4)),
            new SampleOrder("Imran Khan", "9000000104", Map.of("Masala Chai 250 g", 1, "Milk Rusk 300 g", 2, "Sugar 1 kg", 1)),
            new SampleOrder("Kavya Reddy", "9000000105", Map.of("Herbal Shampoo 180 ml", 1, "Neem Soap 125 g", 3, "Toothpaste 150 g", 1)),
            new SampleOrder("Vikram Singh", "9000000106", Map.of("Paneer 200 g", 2, "Whole Wheat Atta 5 kg", 1)),
            new SampleOrder("Meera Iyer", "9000000107", Map.of("Filter Coffee 200 g", 1, "Butter Cookies 200 g", 2, "Chocolate Muffin", 2)));

    @Bean
    ApplicationRunner seedSampleData(AppProperties props, CategoryRepository categories, ItemRepository items,
                                     OrderService orders) {
        return args -> {
            if (!props.sampleData() || categories.count() > 0) return;
            Map<String, Long> ids = new HashMap<>();
            for (SampleCategory c : CATALOG) {
                Category saved = categories.save(new Category(c.name(), c.description(), c.color(), null));
                for (SampleItem i : c.items())
                    ids.put(i.name(), items.save(
                            new Item(i.name(), null, new BigDecimal(i.price()), i.stock(), saved, null)).getId());
            }
            // Real orders through the normal path, so totals, tax and stock are all consistent.
            for (SampleOrder o : ORDERS) {
                List<Line> lines = o.lines().entrySet().stream().map(e -> new Line(ids.get(e.getKey()), e.getValue())).toList();
                orders.create(o.customer(), o.phone(), lines, PaymentMethod.CASH, props.admin().email());
            }
            log.info("Loaded sample data: {} categories, {} items, {} orders", CATALOG.size(), ids.size(), ORDERS.size());
        };
    }
}
