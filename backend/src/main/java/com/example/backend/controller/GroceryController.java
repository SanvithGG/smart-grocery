package com.example.backend.controller;

import com.example.backend.dto.CatalogItemResponse;
import com.example.backend.dto.ExpiryAlertResponse;
import com.example.backend.dto.GrocerySummaryResponse;
import com.example.backend.dto.PhotoScanResponse;
import com.example.backend.dto.RecommendationResponse;
import com.example.backend.dto.SellerOrderCreateRequest;
import com.example.backend.dto.SellerOrderResponse;
import com.example.backend.dto.SellerProductResponse;
import com.example.backend.dto.ShoppingItemDTO;
import com.example.backend.entity.GroceryItem;
import com.example.backend.service.GeminiCatalogService;
import com.example.backend.service.GroceryService;
import com.example.backend.service.SellerService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/grocery")
public class GroceryController {

    private static final long MAX_SCAN_PHOTO_BYTES = 10L * 1024L * 1024L;

    @Autowired
    private GroceryService groceryService;

    @Autowired
    private SellerService sellerService;

    @Autowired
    private GeminiCatalogService geminiCatalogService;

    @GetMapping
    public List<GroceryItem> getItems(
            Principal principal,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean purchased
    ) {
        return groceryService.getItemsByUsername(principal.getName(), category, search, purchased);
    }

    @GetMapping("/categories")
    public List<String> getCategories(Principal principal) {
        if (principal == null) {
            return groceryService.getPublicCategories();
        }
        return groceryService.getCategories(principal.getName());
    }

    @GetMapping("/catalog")
    public List<CatalogItemResponse> getCatalogItems(
            Principal principal,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search
    ) {
        String username = principal != null ? principal.getName() : null;
        return groceryService.getCatalogItems(username, category, search);
    }

    @GetMapping("/seller-products")
    public List<SellerProductResponse> getSellerProducts() {
        return sellerService.getAvailableProducts();
    }

    @PostMapping("/seller-products/{id}/order")
    public SellerOrderResponse createSellerOrder(
            Principal principal,
            @PathVariable Long id,
            @Valid @RequestBody SellerOrderCreateRequest request
    ) {
        return sellerService.createMarketplaceOrder(principal.getName(), id, request);
    }

    @GetMapping("/low-stock")
    public List<GroceryItem> getLowStockItems(Principal principal) {
        return groceryService.getLowStockItems(principal.getName());
    }

    @GetMapping("/shopping-list")
    public List<ShoppingItemDTO> getShoppingList(Principal principal) {
        return groceryService.getSmartShoppingList(principal.getName());
    }

    @GetMapping("/smart-rules")
    public List<com.example.backend.entity.SmartRule> getSmartRules() {
        return groceryService.getSmartRules();
    }

    @GetMapping("/recommendations")
    public List<RecommendationResponse> getRecommendations(Principal principal) {
        return groceryService.getRecommendations(principal.getName());
    }

    @GetMapping("/expiry-alerts")
    public List<ExpiryAlertResponse> getExpiryAlerts(Principal principal) {
        return groceryService.getExpiryAlerts(principal.getName());
    }

    @GetMapping("/summary")
    public GrocerySummaryResponse getSummary(Principal principal) {
        return groceryService.getSummary(principal.getName());
    }

    @PostMapping
    public GroceryItem addItem(Principal principal, @Valid @RequestBody GroceryItem item) {
        return groceryService.addItem(principal.getName(), item);
    }

    @PutMapping("/{id}")
    public GroceryItem updateItem(Principal principal, @PathVariable Long id, @Valid @RequestBody GroceryItem item) {
        return groceryService.updateItem(principal.getName(), id, item);
    }

    @DeleteMapping("/{id}")
    public String deleteItem(Principal principal, @PathVariable Long id) {
        groceryService.deleteItem(principal.getName(), id);
        return "Item deleted successfully";
    }

    @PostMapping("/{id}/acknowledge-expiry-alert")
    public String acknowledgeExpiryAlert(Principal principal, @PathVariable Long id) {
        groceryService.acknowledgeExpiryAlert(principal.getName(), id);
        return "Expiry alert acknowledged and item deleted";
    }

    @PostMapping(value = "/scan-photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> scanGroceryPhoto(@RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Please upload an image file to scan."));
        }
        if (file.getSize() > MAX_SCAN_PHOTO_BYTES) {
            return ResponseEntity.badRequest().body(Map.of("message", "Image exceeds 10 MB size limit. Please upload a smaller photo."));
        }

        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()
                && !contentType.toLowerCase().startsWith("image/")
                && !"application/octet-stream".equalsIgnoreCase(contentType)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Unsupported file type. Please upload a valid image (JPEG, PNG, WEBP)."));
        }

        try {
            PhotoScanResponse response = geminiCatalogService.identifyGroceryItemsFromImage(
                    file.getBytes(),
                    contentType,
                    file.getOriginalFilename()
            );
            return ResponseEntity.ok(response);
        } catch (IOException ex) {
            return ResponseEntity.internalServerError().body(Map.of("message", "Could not read uploaded image: " + ex.getMessage()));
        }
    }
}
