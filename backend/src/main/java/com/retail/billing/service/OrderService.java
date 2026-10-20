package com.retail.billing.service;

import com.retail.billing.config.AppProperties;
import com.retail.billing.domain.Enums.OrderStatus;
import com.retail.billing.domain.Enums.PaymentMethod;
import com.retail.billing.domain.Item;
import com.retail.billing.domain.Order;
import com.retail.billing.domain.OrderItem;
import com.retail.billing.domain.Repositories.ItemRepository;
import com.retail.billing.domain.Repositories.OrderRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Stock is taken when an order is placed. A UPI order that fails or is cancelled gives it back;
 * a payment that still arrives after that (webhook) takes it again.
 * shortcut: a UPI order abandoned without cancel (browser closed) keeps its stock until paid; add a
 * scheduled expiry of old PENDING orders if that happens in practice.
 */
@Service
public class OrderService {
    public static final String WALK_IN = "Walk-in customer";
    private static final DateTimeFormatter NUMBER_DATE = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private final SecureRandom random = new SecureRandom();
    private final ItemRepository items;
    private final OrderRepository orders;
    private final RazorpayGateway razorpay;
    private final AppProperties props;
    private final TransactionTemplate tx;

    public OrderService(ItemRepository items, OrderRepository orders, RazorpayGateway razorpay, AppProperties props,
                        TransactionTemplate tx) {
        this.items = items;
        this.orders = orders;
        this.razorpay = razorpay;
        this.props = props;
        this.tx = tx;
    }

    public record Line(Long itemId, int quantity) {}

    /** Prices come from the database, never from the client. */
    public Order create(String customerName, String phone, List<Line> lines, PaymentMethod method, String cashier) {
        if (method == PaymentMethod.UPI && !razorpay.enabled())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "UPI payments are not configured");

        Map<Long, Integer> qty = new LinkedHashMap<>();
        lines.forEach(l -> qty.merge(l.itemId(), l.quantity(), Integer::sum));

        Order order = tx.execute(s -> {
            Map<Long, Item> found = items.findAllById(qty.keySet()).stream()
                    .collect(Collectors.toMap(Item::getId, Function.identity()));
            if (found.size() != qty.size())
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Some items no longer exist; refresh and retry");

            List<OrderItem> orderItems = new ArrayList<>();
            BigDecimal subtotal = BigDecimal.ZERO;
            for (var e : qty.entrySet()) {
                Item item = found.get(e.getKey());
                if (items.takeStock(item.getId(), e.getValue()) == 0)
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Only " + item.getStock() + " left of " + item.getName());
                orderItems.add(new OrderItem(item.getId(), item.getName(), item.getPrice(), e.getValue()));
                subtotal = subtotal.add(item.getPrice().multiply(BigDecimal.valueOf(e.getValue())));
            }
            BigDecimal tax = subtotal.multiply(props.taxRate()).setScale(2, RoundingMode.HALF_UP);
            return orders.save(new Order(newOrderNumber(), blankTo(customerName, WALK_IN), blankTo(phone, null), orderItems,
                    subtotal.setScale(2, RoundingMode.HALF_UP), tax, method, cashier));
        });

        if (method == PaymentMethod.UPI) {
            // Remote call kept outside any DB transaction; a failure fails the order and returns its stock.
            try {
                order.awaitPayment(razorpay.createOrder(order.getGrandTotal(), order.getOrderNumber()));
            } catch (RuntimeException e) {
                failPending(order.getId());
                throw e;
            }
            order = orders.save(order);
        }
        return order;
    }

    /** Cashier's browser reports a successful Razorpay Checkout. */
    public Order confirmPayment(Long orderId, String razorpayOrderId, String paymentId, String signature) {
        Order order = orders.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        // A bad signature changes nothing: any signed-in user could send one.
        if (!razorpayOrderId.equals(order.getRazorpayOrderId())
                || !razorpay.verifySignature(razorpayOrderId, paymentId, signature))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment verification failed");
        return markPaid(order.getId(), paymentId);
    }

    /** Razorpay webhook (already signature-checked). Unknown orders are ignored. */
    public void paidByWebhook(String razorpayOrderId, String paymentId) {
        orders.findByRazorpayOrderId(razorpayOrderId).ifPresent(o -> markPaid(o.getId(), paymentId));
    }

    /** Called when the cashier closes the payment window without paying. */
    public void cancelPending(Long orderId) {
        failPending(orderId);
    }

    /** Idempotent: the webhook and the cashier's browser may both report the same payment. */
    private Order markPaid(Long orderId, String paymentId) {
        return tx.execute(s -> {
            Order o = orders.findById(orderId).orElseThrow();
            if (o.getStatus() == OrderStatus.COMPLETED) return o;
            if (o.getStatus() == OrderStatus.FAILED)
                o.getItems().forEach(i -> items.addStock(i.getItemId(), -i.getQuantity()));
            o.paid(paymentId);
            return o;
        });
    }

    private void failPending(Long orderId) {
        tx.executeWithoutResult(s -> orders.findById(orderId)
                .filter(o -> o.getStatus() == OrderStatus.PENDING)
                .ifPresent(o -> {
                    o.failed();
                    o.getItems().forEach(i -> items.addStock(i.getItemId(), i.getQuantity()));
                }));
    }

    private static String blankTo(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.strip();
    }

    private String newOrderNumber() {
        return "ORD-" + ZonedDateTime.now(props.timeZone()).format(NUMBER_DATE)
                + "-" + Integer.toHexString(0x1000 + random.nextInt(0xF000)).toUpperCase();
    }
}
