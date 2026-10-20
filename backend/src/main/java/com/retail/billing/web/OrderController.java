package com.retail.billing.web;

import com.retail.billing.config.AppProperties;
import com.retail.billing.domain.Repositories.OrderRepository;
import com.retail.billing.service.OrderService;
import com.retail.billing.service.RazorpayGateway;
import com.retail.billing.web.Dtos.*;
import jakarta.validation.Valid;
import java.time.Instant;
import java.time.LocalDate;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class OrderController {
    private final OrderService orderService;
    private final OrderRepository orders;
    private final RazorpayGateway razorpay;
    private final AppProperties props;

    public OrderController(OrderService orderService, OrderRepository orders, RazorpayGateway razorpay,
                           AppProperties props) {
        this.orderService = orderService;
        this.orders = orders;
        this.razorpay = razorpay;
        this.props = props;
    }

    @GetMapping("/config")
    public ConfigResponse config() {
        return new ConfigResponse(razorpay.enabled(), razorpay.enabled() ? razorpay.keyId() : null, props.taxRate());
    }

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse create(@Valid @RequestBody OrderRequest req, @AuthenticationPrincipal Jwt jwt) {
        var lines = req.items().stream().map(l -> new OrderService.Line(l.itemId(), l.quantity())).toList();
        return OrderResponse.of(orderService.create(req.customerName(), req.phone(), lines, req.paymentMethod(),
                jwt.getSubject()));
    }

    @PostMapping("/orders/{id}/payment")
    @Transactional
    public OrderResponse confirmPayment(@PathVariable Long id, @Valid @RequestBody PaymentRequest req) {
        return OrderResponse.of(orderService.confirmPayment(id, req.razorpayOrderId(), req.razorpayPaymentId(),
                req.razorpaySignature()));
    }

    /** Called when the cashier closes the payment window without paying. */
    @PostMapping("/orders/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable Long id) {
        orderService.cancelPending(id);
    }

    @GetMapping("/orders")
    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> list(@RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        if (page < 0 || size < 1 || size > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bad paging");
        return PageResponse.of(orders.findAllByOrderByCreatedAtDesc(PageRequest.of(page, size)).map(OrderResponse::of));
    }

    @GetMapping("/orders/{id}")
    @Transactional(readOnly = true)
    public OrderResponse get(@PathVariable Long id) {
        return orders.findById(id).map(OrderResponse::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
    }

    @GetMapping("/dashboard")
    @Transactional(readOnly = true)
    public DashboardResponse dashboard() {
        Instant startOfDay = LocalDate.now(props.timeZone()).atStartOfDay(props.timeZone()).toInstant();
        return new DashboardResponse(orders.salesSince(startOfDay), orders.countCompletedSince(startOfDay),
                orders.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 5)).map(OrderResponse::of).getContent());
    }
}
