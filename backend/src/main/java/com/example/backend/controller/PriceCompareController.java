package com.example.backend.controller;

import com.example.backend.dto.BasketOptimizationResponse;
import com.example.backend.dto.CatalogItemResponse;
import com.example.backend.dto.CompareRequest;
import com.example.backend.dto.PriceAlertRequest;
import com.example.backend.dto.PriceAlertResponse;
import com.example.backend.dto.PriceTrendDto;
import com.example.backend.dto.ProductCompareResponse;
import com.example.backend.entity.SellerOrder;
import com.example.backend.repository.SellerOrderRepository;
import com.example.backend.service.GeminiCatalogService;
import com.example.backend.service.GeminiPriceCompareService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/price-compare")
public class PriceCompareController {

    private final GeminiPriceCompareService priceCompareService;
    private final GeminiCatalogService catalogService;
    private final SellerOrderRepository sellerOrderRepository;

    public PriceCompareController(
            GeminiPriceCompareService priceCompareService,
            GeminiCatalogService catalogService,
            SellerOrderRepository sellerOrderRepository
    ) {
        this.priceCompareService = priceCompareService;
        this.catalogService = catalogService;
        this.sellerOrderRepository = sellerOrderRepository;
    }

    @PostMapping("/search")
    public List<ProductCompareResponse> comparePrices(@RequestBody CompareRequest request) {
        List<String> productList = new ArrayList<>();

        if (request.getProducts() != null && !request.getProducts().isEmpty()) {
            productList.addAll(request.getProducts());
        }

        if (productList.isEmpty() && request.getText() != null && !request.getText().isBlank()) {
            // Use Gemini to extract items from text/recipe
            List<CatalogItemResponse> parsed = catalogService.parseRecipeIngredients(request.getText());
            if (parsed != null && !parsed.isEmpty()) {
                for (CatalogItemResponse item : parsed) {
                    if (item.getName() != null && !item.getName().isBlank()) {
                        productList.add(item.getName());
                    }
                }
            } else {
                // Fallback: split by lines/commas if simple list
                String[] lines = request.getText().split("[,\n]+");
                for (String line : lines) {
                    if (!line.trim().isEmpty()) {
                        productList.add(line.trim());
                    }
                }
            }
        }

        return priceCompareService.comparePrices(
                productList,
                request.getPincode(),
                request.getLocation(),
                Boolean.TRUE.equals(request.getForceRefresh())
        );
    }

    @GetMapping("/history")
    public PriceTrendDto getPriceHistory(
            @RequestParam String product,
            @RequestParam(required = false) String pincode
    ) {
        return priceCompareService.getPriceTrend(product, pincode);
    }

    @GetMapping("/alerts")
    public List<PriceAlertResponse> getPriceAlerts() {
        return priceCompareService.getActiveAlerts();
    }

    @PostMapping("/alerts")
    public ResponseEntity<?> createPriceAlert(@RequestBody PriceAlertRequest request) {
        if (request == null || request.getProductQuery() == null || request.getProductQuery().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Product query is required."));
        }
        return ResponseEntity.ok(priceCompareService.createOrUpdateAlert(request));
    }

    @DeleteMapping("/alerts/{id}")
    public ResponseEntity<Void> deletePriceAlert(@PathVariable Long id) {
        priceCompareService.deleteAlert(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/alerts/check")
    public List<PriceAlertResponse> checkPriceAlerts() {
        return priceCompareService.checkAllAlerts();
    }

    @GetMapping("/analytics")
    public Map<String, Object> getMonthlyAnalytics(Authentication authentication) {
        String currentUser = (authentication != null) ? authentication.getName() : null;
        if (currentUser == null || currentUser.isBlank()) {
            return Map.of(
                    "totalSpend", 0.0,
                    "estimatedSavings", 0.0,
                    "orderCount", 0,
                    "categorySpend", Map.of()
            );
        }

        List<SellerOrder> orders = sellerOrderRepository.findAll().stream()
                .filter(o -> o.getCustomerName() != null && o.getCustomerName().equalsIgnoreCase(currentUser))
                .toList();
        double totalSpend = orders.stream().mapToDouble(SellerOrder::getTotalPrice).sum();

        Map<String, Double> categorySpend = orders.stream().collect(
                Collectors.groupingBy(
                        order -> order.getCategory() != null ? order.getCategory() : "General",
                        Collectors.summingDouble(SellerOrder::getTotalPrice)
                )
        );

        double estimatedSavings = totalSpend * 0.12; // Estimated comparison savings benchmark

        return Map.of(
                "totalSpend", totalSpend,
                "estimatedSavings", Math.round(estimatedSavings * 100.0) / 100.0,
                "orderCount", orders.size(),
                "categorySpend", categorySpend
        );
    }

    @PostMapping("/optimize-basket")
    public BasketOptimizationResponse optimizeBasket(@RequestBody List<ProductCompareResponse> products) {
        return priceCompareService.optimizeBasket(products);
    }
}
