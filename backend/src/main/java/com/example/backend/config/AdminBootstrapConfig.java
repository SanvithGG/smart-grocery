package com.example.backend.config;

import com.example.backend.entity.User;
import com.example.backend.entity.UserRole;
import com.example.backend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class AdminBootstrapConfig {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapConfig.class);

    @Bean
    public CommandLineRunner seedAdminUser(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.seed.username:admin}") String username,
            @Value("${app.admin.seed.email:admin@gmail.com}") String email,
            @Value("${app.admin.seed.password:Admin@123}") String password
    ) {
        return args -> {
            String normalizedUsername = username.trim();
            String normalizedEmail = email.trim().toLowerCase();

            User existingAdmin = userRepository.findByUsername(normalizedUsername)
                    .or(() -> userRepository.findByEmail(normalizedEmail))
                    .orElse(null);
            if (existingAdmin != null) {
                log.info("Bootstrap admin account '{}' already exists; skipping password reset.", existingAdmin.getUsername());
                return;
            }

            User admin = new User();
            admin.setUsername(normalizedUsername);
            admin.setEmail(normalizedEmail);
            admin.setPassword(passwordEncoder.encode(password));
            admin.setRole(UserRole.SUPER_ADMIN);
            userRepository.save(admin);
        };
    }

    @Bean
    public CommandLineRunner seedCatalogStock(
            com.example.backend.repository.CatalogStockRepository catalogStockRepository
    ) {
        return args -> {
            if (catalogStockRepository.count() > 0) {
                return;
            }

            java.util.Map<String, String> catalog = new java.util.HashMap<>();
            catalog.put("Milk", "Dairy");
            catalog.put("Bread", "Bakery");
            catalog.put("Eggs", "Dairy");
            catalog.put("Rice", "Grains");
            catalog.put("Wheat Flour", "Grains");
            catalog.put("Apples", "Fruits");
            catalog.put("Bananas", "Fruits");
            catalog.put("Tomatoes", "Vegetables");
            catalog.put("Onions", "Vegetables");
            catalog.put("Potatoes", "Vegetables");
            catalog.put("Cooking Oil", "Essentials");
            catalog.put("Salt", "Essentials");
            catalog.put("Sugar", "Essentials");
            catalog.put("Tea", "Beverages");
            catalog.put("Coffee", "Beverages");
            catalog.put("Biscuits", "Snacks");
            catalog.put("Soap", "Household");
            catalog.put("Detergent", "Household");

            java.util.Map<String, Integer> stock = new java.util.HashMap<>();
            stock.put("Milk", 8);
            stock.put("Bread", 0);
            stock.put("Eggs", 12);
            stock.put("Rice", 15);
            stock.put("Wheat Flour", 7);
            stock.put("Apples", 10);
            stock.put("Bananas", 9);
            stock.put("Tomatoes", 11);
            stock.put("Onions", 6);
            stock.put("Potatoes", 14);
            stock.put("Cooking Oil", 5);
            stock.put("Salt", 18);
            stock.put("Sugar", 13);
            stock.put("Tea", 0);
            stock.put("Coffee", 4);
            stock.put("Biscuits", 16);
            stock.put("Soap", 9);
            stock.put("Detergent", 6);

            catalog.forEach((name, category) -> {
                com.example.backend.entity.CatalogStock s = new com.example.backend.entity.CatalogStock();
                s.setName(name);
                s.setCategory(category);
                s.setQuantity(stock.getOrDefault(name, 0));
                s.setUpdatedAt(java.time.LocalDateTime.now());
                catalogStockRepository.save(s);
            });
        };
    }

    @Bean
    public CommandLineRunner seedSmartRules(
            com.example.backend.repository.SmartRuleRepository smartRuleRepository
    ) {
        return args -> {
            try {
                if (smartRuleRepository.count() > 0) {
                    return;
                }

                java.util.Map<String, Integer> expiryItems = new java.util.HashMap<>();
                expiryItems.put("milk", 3);
                expiryItems.put("bread", 5);
                expiryItems.put("eggs", 14);
                expiryItems.put("rice", 180);
                expiryItems.put("wheat flour", 120);
                expiryItems.put("apples", 10);
                expiryItems.put("bananas", 4);
                expiryItems.put("tomatoes", 7);
                expiryItems.put("onions", 21);
                expiryItems.put("potatoes", 30);
                expiryItems.put("cooking oil", 180);
                expiryItems.put("salt", 365);
                expiryItems.put("sugar", 365);
                expiryItems.put("tea", 180);
                expiryItems.put("coffee", 180);
                expiryItems.put("biscuits", 120);
                expiryItems.put("paneer", 7);
                expiryItems.put("yogurt", 7);
                expiryItems.put("spinach", 3);

                expiryItems.forEach((k, v) -> {
                    com.example.backend.entity.SmartRule rule = new com.example.backend.entity.SmartRule();
                    rule.setItemKey(k);
                    rule.setType(com.example.backend.entity.SmartRule.RuleType.EXPIRY);
                    rule.setValue(String.valueOf(v));
                    smartRuleRepository.save(rule);
                });

                java.util.Map<String, Integer> expiryCategories = new java.util.HashMap<>();
                expiryCategories.put("dairy", 7);
                expiryCategories.put("bakery", 5);
                expiryCategories.put("fruits", 7);
                expiryCategories.put("vegetables", 7);
                expiryCategories.put("grains", 180);
                expiryCategories.put("essentials", 180);
                expiryCategories.put("beverages", 90);
                expiryCategories.put("snacks", 120);
                expiryCategories.put("household", 365);

                expiryCategories.forEach((k, v) -> {
                    com.example.backend.entity.SmartRule rule = new com.example.backend.entity.SmartRule();
                    rule.setItemKey(k);
                    rule.setType(com.example.backend.entity.SmartRule.RuleType.EXPIRY);
                    rule.setValue(String.valueOf(v));
                    smartRuleRepository.save(rule);
                });

                java.util.Map<String, Double> prices = new java.util.HashMap<>();
                prices.put("milk", 32.0);
                prices.put("bread", 28.0);
                prices.put("eggs", 72.0);
                prices.put("rice", 95.0);
                prices.put("wheat flour", 54.0);
                prices.put("apples", 140.0);
                prices.put("bananas", 48.0);
                prices.put("tomatoes", 36.0);
                prices.put("onions", 40.0);
                prices.put("potatoes", 34.0);
                prices.put("cooking oil", 165.0);
                prices.put("salt", 24.0);
                prices.put("sugar", 46.0);
                prices.put("tea", 120.0);
                prices.put("coffee", 185.0);
                prices.put("biscuits", 30.0);
                prices.put("soap", 38.0);
                prices.put("detergent", 110.0);
                prices.put("paneer", 85.0);
                prices.put("yogurt", 42.0);
                prices.put("spinach", 25.0);

                prices.forEach((k, v) -> {
                    com.example.backend.entity.SmartRule rule = new com.example.backend.entity.SmartRule();
                    rule.setItemKey(k);
                    rule.setType(com.example.backend.entity.SmartRule.RuleType.PRICE);
                    rule.setValue(String.valueOf(v));
                    smartRuleRepository.save(rule);
                });
            } catch (Exception e) {
                log.warn("Failed to seed smart rules: {}", e.getMessage());
            }
        };
    }

    @Bean
    public CommandLineRunner seedPriceHistory(
            com.example.backend.repository.PriceCacheRepository priceCacheRepository,
            com.example.backend.repository.PriceAlertRepository priceAlertRepository,
            @Value("${app.seed.demo-data:false}") boolean seedDemoData
    ) {
        return args -> {
            if (!seedDemoData) {
                log.info("Demo price history seeding disabled (set APP_SEED_DEMO_DATA=true to enable).");
                return;
            }
            try {
                String defaultPincode = "560038";
                String defaultLocation = "Indiranagar, Bangalore";

                if (priceCacheRepository.count() == 0) {
                    java.time.LocalDateTime now = java.time.LocalDateTime.now();

                    // Amul Milk 1L: declining trend so live price (₹66) triggers New Lowest Recorded Price
                    seedSnapshotBatch(priceCacheRepository, "Amul Milk 1L", defaultPincode, defaultLocation, now.minusDays(10), 72.0, 74.0, 73.0, 76.0);
                    seedSnapshotBatch(priceCacheRepository, "Amul Milk 1L", defaultPincode, defaultLocation, now.minusDays(7), 70.0, 72.0, 71.0, 75.0);
                    seedSnapshotBatch(priceCacheRepository, "Amul Milk 1L", defaultPincode, defaultLocation, now.minusDays(4), 68.0, 70.0, 69.0, 74.0);
                    seedSnapshotBatch(priceCacheRepository, "Amul Milk 1L", defaultPincode, defaultLocation, now.minusDays(1), 68.0, 69.0, 67.0, 73.0);

                    // Eggs 6 pack: peaked earlier, live price (₹48) matches all-time recorded low
                    seedSnapshotBatch(priceCacheRepository, "Eggs 6 pack", defaultPincode, defaultLocation, now.minusDays(10), 54.0, 56.0, 55.0, 58.0);
                    seedSnapshotBatch(priceCacheRepository, "Eggs 6 pack", defaultPincode, defaultLocation, now.minusDays(7), 51.0, 54.0, 52.0, 56.0);
                    seedSnapshotBatch(priceCacheRepository, "Eggs 6 pack", defaultPincode, defaultLocation, now.minusDays(4), 48.0, 53.0, 50.0, 55.0);
                    seedSnapshotBatch(priceCacheRepository, "Eggs 6 pack", defaultPincode, defaultLocation, now.minusDays(1), 49.0, 52.0, 50.0, 55.0);

                    // Whole Wheat Bread: realistic fluctuations around fallback price
                    double breadBase = 120.0 + (Math.abs("Whole Wheat Bread".hashCode()) % 180);
                    double breadLowest = Math.max(breadBase - 4.0, 40.0);
                    seedSnapshotBatch(priceCacheRepository, "Whole Wheat Bread", defaultPincode, defaultLocation, now.minusDays(10), breadBase + 2, breadBase + 7, breadBase + 4, breadLowest - 2);
                    seedSnapshotBatch(priceCacheRepository, "Whole Wheat Bread", defaultPincode, defaultLocation, now.minusDays(7), breadBase + 5, breadBase + 9, breadBase + 6, breadLowest + 4);
                    seedSnapshotBatch(priceCacheRepository, "Whole Wheat Bread", defaultPincode, defaultLocation, now.minusDays(4), breadBase + 3, breadBase + 6, breadBase + 5, breadLowest + 2);
                    seedSnapshotBatch(priceCacheRepository, "Whole Wheat Bread", defaultPincode, defaultLocation, now.minusDays(1), breadBase + 1, breadBase + 5, breadBase + 3, breadLowest - 1);
                }

                if (priceAlertRepository.count() == 0) {
                    com.example.backend.entity.PriceAlert milkAlert = new com.example.backend.entity.PriceAlert(
                            "Amul Milk 1L", defaultPincode, defaultLocation, 68.0, 72.0, 66.0, 66.0, "Blinkit"
                    );
                    milkAlert.setTriggered(true);
                    priceAlertRepository.save(milkAlert);

                    com.example.backend.entity.PriceAlert eggsAlert = new com.example.backend.entity.PriceAlert(
                            "Eggs 6 pack", defaultPincode, defaultLocation, 50.0, 54.0, 48.0, 48.0, "Blinkit"
                    );
                    eggsAlert.setTriggered(true);
                    priceAlertRepository.save(eggsAlert);
                }
            } catch (Exception e) {
                log.warn("Failed to seed price history: {}", e.getMessage());
            }
        };
    }

    private void seedSnapshotBatch(
            com.example.backend.repository.PriceCacheRepository repo,
            String productQuery,
            String pincode,
            String location,
            java.time.LocalDateTime fetchedAt,
            double blinkitPrice,
            double swiggyPrice,
            double zeptoPrice,
            double amazonPrice
    ) {
        double minPrice = Math.min(Math.min(blinkitPrice, swiggyPrice), Math.min(zeptoPrice, amazonPrice));
        java.util.List<Object[]> entries = java.util.List.of(
                new Object[]{"Blinkit", blinkitPrice},
                new Object[]{"Swiggy Instamart", swiggyPrice},
                new Object[]{"Zepto", zeptoPrice},
                new Object[]{"Amazon India", amazonPrice}
        );
        for (Object[] entry : entries) {
            String site = (String) entry[0];
            double price = (Double) entry[1];
            com.example.backend.entity.PriceCache cache = new com.example.backend.entity.PriceCache(
                    productQuery,
                    site,
                    price,
                    productQuery,
                    null,
                    4.6,
                    true,
                    Math.abs(price - minPrice) < 0.01,
                    null,
                    pincode,
                    location
            );
            cache.setFetchedAt(fetchedAt);
            repo.save(cache);
        }
    }
}
