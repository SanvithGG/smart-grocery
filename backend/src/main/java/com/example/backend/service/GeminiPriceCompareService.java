package com.example.backend.service;

import com.example.backend.dto.BasketOptimizationResponse;
import com.example.backend.dto.PriceAlertRequest;
import com.example.backend.dto.PriceAlertResponse;
import com.example.backend.dto.PriceHistoryPointDto;
import com.example.backend.dto.PriceOptionDto;
import com.example.backend.dto.PriceTrendDto;
import com.example.backend.dto.ProductCompareResponse;
import com.example.backend.dto.SplitBasketDto;
import com.example.backend.dto.SplitStoreBucketDto;
import com.example.backend.dto.StoreBasketDto;
import com.example.backend.entity.PriceAlert;
import com.example.backend.entity.PriceCache;
import com.example.backend.repository.PriceAlertRepository;
import com.example.backend.repository.PriceCacheRepository;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class GeminiPriceCompareService {

    private static final Logger log = LoggerFactory.getLogger(GeminiPriceCompareService.class);

    private static final String GEMINI_API_URL_TEMPLATE =
            "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent";
    private static final DateTimeFormatter HISTORY_DAY_FORMAT = DateTimeFormatter.ofPattern("MMM d");
    private static final DateTimeFormatter HISTORY_TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm");

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final RestClient restClient;
    private final PriceCacheRepository priceCacheRepository;
    private final PriceAlertRepository priceAlertRepository;
    private final String apiKey;
    private final String model;

    public GeminiPriceCompareService(
            PriceCacheRepository priceCacheRepository,
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String model
    ) {
        this(priceCacheRepository, null, apiKey, model);
    }

    @Autowired
    public GeminiPriceCompareService(
            PriceCacheRepository priceCacheRepository,
            PriceAlertRepository priceAlertRepository,
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String model
    ) {
        this.priceCacheRepository = priceCacheRepository;
        this.priceAlertRepository = priceAlertRepository;
        this.restClient = RestClient.create();
        this.apiKey = apiKey;
        this.model = model;
    }

    public List<ProductCompareResponse> comparePrices(List<String> rawProducts) {
        return comparePrices(rawProducts, null, null, false);
    }

    public List<ProductCompareResponse> comparePrices(List<String> rawProducts, String pincode, String location) {
        return comparePrices(rawProducts, pincode, location, false);
    }

    public List<ProductCompareResponse> comparePrices(List<String> rawProducts, String pincode, String location, boolean forceRefresh) {
        if (rawProducts == null || rawProducts.isEmpty()) {
            return List.of();
        }

        List<ProductCompareResponse> responseList = new ArrayList<>();
        LocalDateTime cutoff = LocalDateTime.now().minusHours(6);

        for (String rawProduct : rawProducts) {
            String product = rawProduct.trim();
            if (product.isBlank()) continue;

            boolean hasPincode = (pincode != null && !pincode.isBlank());
            if (!forceRefresh) {
                List<PriceCache> cached = hasPincode
                        ? priceCacheRepository.findByProductQueryIgnoreCaseAndPincodeIgnoreCaseAndFetchedAtAfter(product, pincode.trim(), cutoff)
                        : priceCacheRepository.findByProductQueryIgnoreCaseAndFetchedAtAfter(product, cutoff);
                if (!cached.isEmpty()) {
                    ProductCompareResponse cachedResponse = mapCachedToResponse(product, cached, pincode, location);
                    PriceTrendDto trend = computePriceTrend(product, pincode, cachedResponse.getOptions());
                    cachedResponse.setPriceTrend(trend);
                    syncActiveAlert(product, pincode, location, cachedResponse.getOptions(), trend);
                    responseList.add(cachedResponse);
                    continue;
                }
            }

            // Fetch live pricing via Gemini Grounded Search
            FetchResult fetchResult = fetchPricesWithSource(product, pincode, location);
            List<PriceOptionDto> options = fetchResult.options();

            String imageUrl = resolveProductImageUrl(product, options);
            markCheapest(options);

            // Never pollute cache or price alerts with estimated fallback data
            PriceTrendDto trend;
            if (fetchResult.live()) {
                saveToCache(product, options, imageUrl, pincode, location);
                trend = computePriceTrend(product, pincode, options);
                syncActiveAlert(product, pincode, location, options, trend);
            } else {
                trend = computePriceTrend(product, pincode, List.of());
            }

            ProductCompareResponse response = new ProductCompareResponse(product, imageUrl, options, pincode, location);
            response.setPriceTrend(trend);
            response.setDataSource(fetchResult.live() ? "LIVE" : "ESTIMATED");
            response.setFetchedAt(LocalDateTime.now().toString());
            response.setDataNote(fetchResult.note());
            responseList.add(response);
        }

        return responseList;
    }

    private void markCheapest(List<PriceOptionDto> options) {
        if (options == null || options.isEmpty()) return;
        double minPrice = options.stream()
                .filter(opt -> opt != null)
                .mapToDouble(opt -> opt.getPrice())
                .min()
                .orElse(Double.MAX_VALUE);
        for (PriceOptionDto opt : options) {
            if (opt != null) {
                opt.setIsCheapest(Math.abs(opt.getPrice() - minPrice) < 0.01);
            }
        }
    }

    private void saveToCache(String productQuery, List<PriceOptionDto> options, String defaultImageUrl, String pincode, String location) {
        try {
            // Preserve historical PriceCache rows as snapshots instead of deleting prior entries
            LocalDateTime snapshotTime = LocalDateTime.now();
            for (PriceOptionDto opt : options) {
                String img = (opt.getImageUrl() != null && !opt.getImageUrl().isBlank()) ? opt.getImageUrl() : defaultImageUrl;
                opt.setImageUrl(img);
                PriceCache entity = new PriceCache(
                        productQuery,
                        opt.getSite(),
                        opt.getPrice(),
                        opt.getProductTitle(),
                        opt.getProductUrl(),
                        opt.getRating(),
                        opt.getInStock(),
                        opt.getIsCheapest(),
                        img,
                        pincode != null && !pincode.isBlank() ? pincode.trim() : null,
                        location != null && !location.isBlank() ? location.trim() : null
                );
                entity.setFetchedAt(snapshotTime);
                priceCacheRepository.save(entity);
            }
        } catch (Exception ignored) {
        }
    }

    private ProductCompareResponse mapCachedToResponse(String product, List<PriceCache> cached, String pincode, String location) {
        // Keep only the most recent snapshot entry per store when multiple snapshots exist within the cache window
        Map<String, PriceCache> latestBySite = new LinkedHashMap<>();
        for (PriceCache entry : cached) {
            if (entry == null || entry.getSite() == null) continue;
            String siteKey = entry.getSite().trim().toLowerCase();
            PriceCache existing = latestBySite.get(siteKey);
            if (existing == null || (entry.getFetchedAt() != null && existing.getFetchedAt() != null
                    && !entry.getFetchedAt().isBefore(existing.getFetchedAt()))) {
                latestBySite.put(siteKey, entry);
            }
        }
        List<PriceCache> latestEntries = new ArrayList<>(latestBySite.values());

        String mainImage = latestEntries.stream()
                .map(PriceCache::getImageUrl)
                .filter(url -> url != null && !url.isBlank())
                .findFirst()
                .orElseGet(() -> resolveProductImageUrl(product, List.of()));

        List<PriceOptionDto> dtos = latestEntries.stream().map(c -> new PriceOptionDto(
                c.getSite(),
                c.getPrice(),
                c.getProductTitle(),
                c.getProductUrl(),
                c.getRating(),
                c.getInStock(),
                c.getIsCheapest(),
                (c.getImageUrl() != null && !c.getImageUrl().isBlank()) ? c.getImageUrl() : mainImage
        )).collect(Collectors.toList());

        markCheapest(dtos);
        String resolvedPincode = (pincode != null && !pincode.isBlank()) ? pincode : (latestEntries.isEmpty() ? null : latestEntries.get(0).getPincode());
        String resolvedLocation = (location != null && !location.isBlank()) ? location : (latestEntries.isEmpty() ? null : latestEntries.get(0).getLocation());
        ProductCompareResponse response = new ProductCompareResponse(product, mainImage, dtos, resolvedPincode, resolvedLocation);
        response.setDataSource("CACHED");
        LocalDateTime latestFetch = latestEntries.stream()
                .map(PriceCache::getFetchedAt)
                .filter(Objects::nonNull)
                .max(LocalDateTime::compareTo)
                .orElse(null);
        response.setFetchedAt(latestFetch != null ? latestFetch.toString() : null);
        response.setDataNote("Cached snapshot from previous search.");
        return response;
    }

    public PriceTrendDto getPriceTrend(String productQuery, String pincode) {
        if (productQuery == null || productQuery.isBlank()) {
            return new PriceTrendDto(0, 0, 0, 0, 0, 0, false, "NEW", null, 0, List.of());
        }
        return computePriceTrend(productQuery.trim(), pincode, List.of());
    }

    public PriceTrendDto computePriceTrend(String productQuery, String pincode, List<PriceOptionDto> currentOptions) {
        boolean hasPincode = (pincode != null && !pincode.isBlank());
        List<PriceCache> rows = hasPincode
                ? priceCacheRepository.findByProductQueryIgnoreCaseAndPincodeIgnoreCaseOrderByFetchedAtAsc(productQuery, pincode.trim())
                : priceCacheRepository.findByProductQueryIgnoreCaseOrderByFetchedAtAsc(productQuery);

        List<PriceHistoryPointDto> history = buildHistoryPoints(rows, currentOptions);
        if (history.isEmpty()) {
            return new PriceTrendDto(0, 0, 0, 0, 0, 0, false, "NEW", null, 0, List.of());
        }

        double currentLowest = history.get(history.size() - 1).getLowestPrice();
        if (currentOptions != null && !currentOptions.isEmpty()) {
            double liveLowest = currentOptions.stream()
                    .filter(o -> o != null && o.getPrice() > 0)
                    .mapToDouble(PriceOptionDto::getPrice)
                    .min()
                    .orElse(currentLowest);
            currentLowest = round(liveLowest);
        }

        double historicalLowest = history.stream().mapToDouble(PriceHistoryPointDto::getLowestPrice).min().orElse(currentLowest);
        historicalLowest = Math.min(historicalLowest, currentLowest);
        double historicalHighest = history.stream().mapToDouble(PriceHistoryPointDto::getLowestPrice).max().orElse(currentLowest);
        historicalHighest = Math.max(historicalHighest, currentLowest);

        if (history.size() < 2) {
            return new PriceTrendDto(
                    round(currentLowest),
                    round(historicalLowest),
                    round(historicalHighest),
                    round(currentLowest),
                    0.0,
                    0.0,
                    false,
                    "NEW",
                    null,
                    history.size(),
                    history
            );
        }

        double previousLowest = history.get(history.size() - 2).getLowestPrice();
        double priorMin = history.subList(0, history.size() - 1).stream()
                .mapToDouble(PriceHistoryPointDto::getLowestPrice)
                .min()
                .orElse(previousLowest);

        double changeAmount = round(currentLowest - previousLowest);
        double changePercent = previousLowest > 0
                ? roundOneDecimal(((currentLowest - previousLowest) / previousLowest) * 100.0)
                : 0.0;

        boolean isLowestRecorded = (currentLowest <= priorMin + 0.01) && (currentLowest < historicalHighest - 0.01);

        String direction;
        if (changeAmount < -0.01) {
            direction = "DOWN";
        } else if (changeAmount > 0.01) {
            direction = "UP";
        } else {
            direction = "STABLE";
        }

        String alertMessage = null;
        if (isLowestRecorded) {
            if (currentLowest < priorMin - 0.01) {
                double dropFromPrior = round(priorMin - currentLowest);
                double pctFromPrior = priorMin > 0 ? roundOneDecimal((dropFromPrior / priorMin) * 100.0) : 0.0;
                alertMessage = String.format("New lowest recorded price! ₹%.0f (down ₹%.0f / %.1f%%)", currentLowest, dropFromPrior, pctFromPrior);
            } else {
                alertMessage = String.format("At lowest recorded price ₹%.0f (down from ₹%.0f peak)", currentLowest, historicalHighest);
            }
        } else if ("DOWN".equals(direction)) {
            alertMessage = String.format("Price dropped ₹%.0f (%.1f%%) vs last snapshot", Math.abs(changeAmount), Math.abs(changePercent));
        }

        return new PriceTrendDto(
                round(currentLowest),
                round(historicalLowest),
                round(historicalHighest),
                round(previousLowest),
                changeAmount,
                changePercent,
                isLowestRecorded,
                direction,
                alertMessage,
                history.size(),
                history
        );
    }

    private List<PriceHistoryPointDto> buildHistoryPoints(List<PriceCache> rows, List<PriceOptionDto> currentOptions) {
        List<PriceHistoryPointDto> points = new ArrayList<>();
        if (rows != null && !rows.isEmpty()) {
            List<PriceCache> sorted = rows.stream()
                    .filter(r -> r != null && r.getPrice() > 0)
                    .sorted(Comparator.comparing(r -> r.getFetchedAt() != null ? r.getFetchedAt() : LocalDateTime.MIN))
                    .collect(Collectors.toList());

            List<List<PriceCache>> buckets = new ArrayList<>();
            LocalDateTime bucketStart = null;
            List<PriceCache> currentBucket = null;

            for (PriceCache row : sorted) {
                LocalDateTime ts = row.getFetchedAt() != null ? row.getFetchedAt() : LocalDateTime.now();
                if (currentBucket == null || ChronoUnit.SECONDS.between(bucketStart, ts) > 2) {
                    bucketStart = ts;
                    currentBucket = new ArrayList<>();
                    buckets.add(currentBucket);
                }
                currentBucket.add(row);
            }

            LocalDate today = LocalDate.now();
            for (List<PriceCache> bucket : buckets) {
                PriceCache minEntry = bucket.stream()
                        .min(Comparator.comparingDouble(PriceCache::getPrice))
                        .orElse(bucket.get(0));
                double avg = bucket.stream().mapToDouble(PriceCache::getPrice).average().orElse(minEntry.getPrice());
                LocalDateTime ts = minEntry.getFetchedAt() != null ? minEntry.getFetchedAt() : LocalDateTime.now();
                String label = ts.toLocalDate().equals(today)
                        ? "Today " + ts.format(HISTORY_TIME_FORMAT)
                        : ts.format(HISTORY_DAY_FORMAT);
                points.add(new PriceHistoryPointDto(
                        ts.toString(),
                        label,
                        round(minEntry.getPrice()),
                        round(avg),
                        minEntry.getSite()
                ));
            }
        }

        if (points.isEmpty() && currentOptions != null && !currentOptions.isEmpty()) {
            PriceOptionDto minOpt = currentOptions.stream()
                    .filter(o -> o != null && o.getPrice() > 0)
                    .min(Comparator.comparingDouble(PriceOptionDto::getPrice))
                    .orElse(null);
            if (minOpt != null) {
                double avg = currentOptions.stream()
                        .filter(o -> o != null && o.getPrice() > 0)
                        .mapToDouble(PriceOptionDto::getPrice)
                        .average()
                        .orElse(minOpt.getPrice());
                LocalDateTime now = LocalDateTime.now();
                points.add(new PriceHistoryPointDto(
                        now.toString(),
                        "Today " + now.format(HISTORY_TIME_FORMAT),
                        round(minOpt.getPrice()),
                        round(avg),
                        minOpt.getSite()
                ));
            }
        }
        return points;
    }

    public PriceAlertResponse createOrUpdateAlert(PriceAlertRequest request) {
        if (priceAlertRepository == null) {
            throw new IllegalStateException("PriceAlertRepository is not configured");
        }
        if (request == null || request.getProductQuery() == null || request.getProductQuery().isBlank()) {
            throw new IllegalArgumentException("Product query is required to track price alerts");
        }

        String product = request.getProductQuery().trim();
        String pincode = (request.getPincode() != null && !request.getPincode().isBlank()) ? request.getPincode().trim() : null;
        String location = (request.getLocation() != null && !request.getLocation().isBlank()) ? request.getLocation().trim() : null;

        PriceTrendDto trend = computePriceTrend(product, pincode, List.of());
        double currentPrice = (request.getCurrentPrice() != null && request.getCurrentPrice() > 0)
                ? round(request.getCurrentPrice())
                : trend.getCurrentLowestPrice();

        String bestSite = request.getBestSite();
        if ((bestSite == null || bestSite.isBlank()) && trend.getHistory() != null && !trend.getHistory().isEmpty()) {
            bestSite = trend.getHistory().get(trend.getHistory().size() - 1).getBestSite();
        }

        if (currentPrice <= 0) {
            List<ProductCompareResponse> fetched = comparePrices(List.of(product), pincode, location, false);
            if (!fetched.isEmpty() && fetched.get(0).getOptions() != null && !fetched.get(0).getOptions().isEmpty()) {
                PriceOptionDto cheapest = fetched.get(0).getOptions().stream()
                        .filter(o -> o != null && o.getPrice() > 0)
                        .min(Comparator.comparingDouble(PriceOptionDto::getPrice))
                        .orElse(null);
                if (cheapest != null) {
                    currentPrice = round(cheapest.getPrice());
                    bestSite = cheapest.getSite();
                }
                if (fetched.get(0).getPriceTrend() != null) {
                    trend = fetched.get(0).getPriceTrend();
                }
            }
        }

        final double resolvedPrice = currentPrice;
        final String resolvedBestSite = bestSite;
        final PriceTrendDto resolvedTrend = trend;

        Optional<PriceAlert> existingOpt = (pincode != null)
                ? priceAlertRepository.findFirstByProductQueryIgnoreCaseAndPincodeIgnoreCaseAndActiveTrue(product, pincode)
                : priceAlertRepository.findFirstByProductQueryIgnoreCaseAndPincodeIsNullAndActiveTrue(product);

        PriceAlert alert = existingOpt.orElseGet(() -> new PriceAlert(
                product,
                pincode,
                location,
                request.getTargetPrice(),
                resolvedPrice > 0 ? resolvedPrice : null,
                resolvedTrend.getHistoricalLowestPrice() > 0 ? resolvedTrend.getHistoricalLowestPrice() : (resolvedPrice > 0 ? resolvedPrice : null),
                resolvedPrice > 0 ? resolvedPrice : null,
                resolvedBestSite
        ));

        if (request.getTargetPrice() != null) {
            alert.setTargetPrice(request.getTargetPrice());
        }
        if (location != null) {
            alert.setLocation(location);
        }
        if (currentPrice > 0) {
            alert.setLastCheckedPrice(currentPrice);
            if (alert.getBaselinePrice() == null || alert.getBaselinePrice() <= 0) {
                alert.setBaselinePrice(currentPrice);
            }
            double prevLowest = alert.getLowestSeenPrice() != null && alert.getLowestSeenPrice() > 0
                    ? alert.getLowestSeenPrice()
                    : currentPrice;
            double historicalMin = trend.getHistoricalLowestPrice() > 0 ? trend.getHistoricalLowestPrice() : currentPrice;
            alert.setLowestSeenPrice(round(Math.min(prevLowest, Math.min(currentPrice, historicalMin))));
        }
        if (bestSite != null && !bestSite.isBlank()) {
            alert.setBestSite(bestSite);
        }
        alert.setActive(true);
        alert.setLastCheckedAt(LocalDateTime.now());
        evaluateAlertTrigger(alert, trend);

        PriceAlert saved = priceAlertRepository.save(alert);
        return toAlertResponse(saved, trend);
    }

    public List<PriceAlertResponse> getActiveAlerts() {
        if (priceAlertRepository == null) {
            return List.of();
        }
        return priceAlertRepository.findByActiveTrueOrderByCreatedAtDesc().stream()
                .map(alert -> {
                    PriceTrendDto trend = computePriceTrend(alert.getProductQuery(), alert.getPincode(), List.of());
                    evaluateAlertTrigger(alert, trend);
                    return toAlertResponse(alert, trend);
                })
                .collect(Collectors.toList());
    }

    public void deleteAlert(Long id) {
        if (priceAlertRepository == null || id == null) {
            return;
        }
        priceAlertRepository.findById(id).ifPresent(priceAlertRepository::delete);
    }

    public List<PriceAlertResponse> checkAllAlerts() {
        if (priceAlertRepository == null) {
            return List.of();
        }
        List<PriceAlert> activeAlerts = priceAlertRepository.findByActiveTrueOrderByCreatedAtDesc();
        List<PriceAlertResponse> responses = new ArrayList<>();

        for (PriceAlert alert : activeAlerts) {
            List<ProductCompareResponse> refreshed = comparePrices(
                    List.of(alert.getProductQuery()),
                    alert.getPincode(),
                    alert.getLocation(),
                    true
            );
            PriceTrendDto trend = !refreshed.isEmpty() && refreshed.get(0).getPriceTrend() != null
                    ? refreshed.get(0).getPriceTrend()
                    : computePriceTrend(alert.getProductQuery(), alert.getPincode(), List.of());

            PriceAlert updated = priceAlertRepository.findById(alert.getId()).orElse(alert);
            evaluateAlertTrigger(updated, trend);
            updated = priceAlertRepository.save(updated);
            responses.add(toAlertResponse(updated, trend));
        }

        return responses;
    }

    private void syncActiveAlert(String product, String pincode, String location, List<PriceOptionDto> options, PriceTrendDto trend) {
        if (priceAlertRepository == null || options == null || options.isEmpty()) {
            return;
        }
        try {
            String normalizedPincode = (pincode != null && !pincode.isBlank()) ? pincode.trim() : null;
            Optional<PriceAlert> optAlert = normalizedPincode != null
                    ? priceAlertRepository.findFirstByProductQueryIgnoreCaseAndPincodeIgnoreCaseAndActiveTrue(product, normalizedPincode)
                    : priceAlertRepository.findFirstByProductQueryIgnoreCaseAndPincodeIsNullAndActiveTrue(product);
            if (optAlert.isEmpty()) {
                return;
            }

            PriceOptionDto cheapest = options.stream()
                    .filter(o -> o != null && o.getPrice() > 0)
                    .min(Comparator.comparingDouble(PriceOptionDto::getPrice))
                    .orElse(null);
            if (cheapest == null) {
                return;
            }

            PriceAlert alert = optAlert.get();
            alert.setLastCheckedPrice(round(cheapest.getPrice()));
            alert.setBestSite(cheapest.getSite());
            if (location != null && !location.isBlank()) {
                alert.setLocation(location.trim());
            }
            if (alert.getLowestSeenPrice() == null || cheapest.getPrice() < alert.getLowestSeenPrice()) {
                alert.setLowestSeenPrice(round(cheapest.getPrice()));
            }
            alert.setLastCheckedAt(LocalDateTime.now());
            evaluateAlertTrigger(alert, trend);
            priceAlertRepository.save(alert);
        } catch (Exception ignored) {
        }
    }

    private String evaluateAlertTrigger(PriceAlert alert, PriceTrendDto trend) {
        Double current = alert.getLastCheckedPrice();
        if ((current == null || current <= 0) && trend != null && trend.getCurrentLowestPrice() > 0) {
            current = trend.getCurrentLowestPrice();
            alert.setLastCheckedPrice(current);
        }
        boolean lowestRecorded = trend != null && Boolean.TRUE.equals(trend.getIsLowestRecordedPrice());

        if (current != null && alert.getTargetPrice() != null && current <= alert.getTargetPrice() + 0.01) {
            alert.setTriggered(true);
            return String.format("Target hit! ₹%.0f ≤ ₹%.0f target", current, alert.getTargetPrice());
        }
        if (lowestRecorded) {
            alert.setTriggered(true);
            return trend.getAlertMessage() != null ? trend.getAlertMessage() : "At lowest recorded price";
        }
        if (current != null && alert.getBaselinePrice() != null && current < alert.getBaselinePrice() - 0.01) {
            alert.setTriggered(true);
            double diff = round(alert.getBaselinePrice() - current);
            return String.format("Dropped ₹%.0f since you started tracking", diff);
        }

        alert.setTriggered(false);
        return null;
    }

    private PriceAlertResponse toAlertResponse(PriceAlert alert, PriceTrendDto trend) {
        PriceAlertResponse dto = new PriceAlertResponse();
        dto.setId(alert.getId());
        dto.setProductQuery(alert.getProductQuery());
        dto.setPincode(alert.getPincode());
        dto.setLocation(alert.getLocation());
        dto.setTargetPrice(alert.getTargetPrice());
        dto.setBaselinePrice(alert.getBaselinePrice());
        dto.setLowestSeenPrice(alert.getLowestSeenPrice());
        dto.setLastCheckedPrice(alert.getLastCheckedPrice());
        dto.setBestSite(alert.getBestSite());
        dto.setActive(alert.getActive());
        dto.setTriggered(alert.getTriggered());
        dto.setIsLowestRecordedPrice(trend != null && Boolean.TRUE.equals(trend.getIsLowestRecordedPrice()));
        dto.setAlertReason(evaluateAlertTrigger(alert, trend));
        dto.setCreatedAt(alert.getCreatedAt());
        dto.setLastCheckedAt(alert.getLastCheckedAt());
        dto.setPriceTrend(trend);
        return dto;
    }

    private double roundOneDecimal(double val) {
        return Math.round(val * 10.0) / 10.0;
    }

    private record FetchResult(List<PriceOptionDto> options, boolean live, String note) {}

    private FetchResult fetchPricesWithSource(String product, String pincode, String location) {
        if (apiKey == null || apiKey.isBlank()) {
            return new FetchResult(
                    generateFallbackOffers(product),
                    false,
                    "Live web search API key is not configured — showing estimated sample prices."
            );
        }

        String locationHint = "";
        if (location != null && !location.isBlank()) {
            locationHint = " in " + location.trim() + (pincode != null && !pincode.isBlank() ? " (PIN " + pincode.trim() + ")" : "");
        } else if (pincode != null && !pincode.isBlank()) {
            locationHint = " for India PIN code " + pincode.trim();
        }

        try {
            String prompt = String.format(
                "You are an Indian grocery price comparison assistant with live web search. " +
                "Search for the REAL current price of '%s'%s on these Indian e-commerce platforms: " +
                "Blinkit, Swiggy Instamart, Zepto, Amazon India, Flipkart, and BigBasket. " +
                "Return ONLY a strict JSON array (NO markdown, NO explanation, NO code fences). " +
                "Each object MUST have exactly these keys: " +
                "\"site\" (store name string), " +
                "\"price\" (actual current MRP/selling price as a number in INR), " +
                "\"productTitle\" (the EXACT product name as listed on the store website), " +
                "\"productUrl\" (the DIRECT URL to the specific product listing page on that store - NOT a search URL, NOT homepage), " +
                "\"rating\" (product rating as a decimal number, e.g. 4.5), " +
                "\"inStock\" (boolean, true if available). " +
                "Return at least 4 platform results. Use google_search to find real prices.", product, locationHint);

            Map<String, Object> requestBody = Map.of(
                    "contents", List.of(
                            Map.of("parts", List.of(Map.of("text", prompt)))
                    ),
                    "tools", List.of(
                            Map.of("google_search", Map.of())
                    ),
                    "generationConfig", Map.of(
                            "temperature", 0.1
                    )
            );

            String responseBody = restClient.post()
                    .uri(String.format(GEMINI_API_URL_TEMPLATE, model))
                    .header("x-goog-api-key", apiKey)
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            List<PriceOptionDto> parsed = parseGeminiResponse(responseBody, product);
            if (parsed != null && parsed.size() >= 2) {
                return new FetchResult(parsed, true, "Live web-search estimate — confirm exact checkout price on store.");
            }
            log.warn("Gemini returned insufficient results ({}) for '{}' — falling back to estimates.",
                    parsed == null ? 0 : parsed.size(), product);
            return new FetchResult(
                    generateFallbackOffers(product),
                    false,
                    "Live web search returned too few offers — showing estimated sample prices."
            );
        } catch (Exception e) {
            log.warn("Gemini API error for '{}': {}", product, e.getMessage());
            return new FetchResult(
                    generateFallbackOffers(product),
                    false,
                    "Live pricing temporarily unavailable — check store links for exact checkout prices."
            );
        }
    }

    private List<PriceOptionDto> parseGeminiResponse(String responseBody, String product) {
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode candidates = root.path("candidates");
            if (candidates.isArray() && !candidates.isEmpty()) {
                JsonNode parts = candidates.get(0).path("content").path("parts");
                if (parts.isArray() && !parts.isEmpty()) {
                    String text = parts.get(0).path("text").asText();
                    String cleanJson = extractJsonArray(text);

                    // Parse manually to handle string prices like "₹213" or "?213"
                    JsonNode arrayNode = objectMapper.readTree(cleanJson);
                    if (!arrayNode.isArray() || arrayNode.isEmpty()) {
                        return generateFallbackOffers(product);
                    }

                    String encoded = java.net.URLEncoder.encode(product, java.nio.charset.StandardCharsets.UTF_8);
                    String defaultImg = resolveProductImageUrl(product, List.of());
                    List<PriceOptionDto> options = new java.util.ArrayList<>();

                    for (JsonNode node : arrayNode) {
                        String site = node.has("site") ? node.get("site").asText("") : "";
                        String productTitle = node.has("productTitle") ? node.get("productTitle").asText("") : product;
                        String rawUrl = node.has("productUrl") ? node.get("productUrl").asText("") : "";

                        // Parse price: handle "₹213", "?213", 213, "213.00", null
                        double price = 0;
                        if (node.has("price") && !node.get("price").isNull()) {
                            if (node.get("price").isNumber()) {
                                price = node.get("price").asDouble(0);
                            } else {
                                String priceStr = node.get("price").asText("0")
                                        .replaceAll("[^0-9.]", ""); // strip ₹, ?, commas, etc.
                                try { price = Double.parseDouble(priceStr); } catch (NumberFormatException ignored) {}
                            }
                        }
                        if (price <= 0) continue; // skip entries without valid price

                        // Parse rating: handle null, "4.3", 4.3
                        Double rating = null;
                        if (node.has("rating") && !node.get("rating").isNull()) {
                            if (node.get("rating").isNumber()) {
                                rating = node.get("rating").asDouble();
                            } else {
                                try { rating = Double.valueOf(node.get("rating").asText("0")); } catch (NumberFormatException ignored) {}
                            }
                        }

                        boolean inStock = !node.has("inStock") || node.get("inStock").isNull() || node.get("inStock").asBoolean(true);

                        // Fix redirect URLs: replace vertexaisearch redirects with direct store search URLs
                        String productUrl = resolveStoreUrl(site, productTitle, rawUrl, encoded);

                        options.add(new PriceOptionDto(site, price, productTitle, productUrl, rating, inStock, false, defaultImg));
                    }

                    if (!options.isEmpty()) {
                        return options;
                    }
                }
            }
        } catch (com.fasterxml.jackson.core.JsonProcessingException | IllegalArgumentException | NullPointerException e) {
            log.warn("Gemini response parse error for '{}': {}", product, e.getMessage());
        }
        return generateFallbackOffers(product);
    }

    /**
     * Resolves a usable store URL. If the raw URL from Gemini is a vertexaisearch redirect or
     * just a homepage, generate a direct product search URL on the store instead.
     */
    private String resolveStoreUrl(String site, String productTitle, String rawUrl, String encodedProduct) {
        // If it's a real direct product URL (not a redirect or generic page), use it
        if (rawUrl != null && !rawUrl.isBlank()
                && !rawUrl.contains("vertexaisearch.cloud.google.com")
                && !rawUrl.contains("grounding-api-redirect")
                && rawUrl.startsWith("http")
                && rawUrl.length() > 30
                && !rawUrl.endsWith(".com")
                && !rawUrl.endsWith(".in")
                && !rawUrl.endsWith(".com/")
                && !rawUrl.endsWith(".in/")) {
            return rawUrl;
        }

        // Build a direct search URL for the store
        String s = (site != null ? site : "").toLowerCase();
        String query = java.net.URLEncoder.encode(productTitle != null ? productTitle : "", java.nio.charset.StandardCharsets.UTF_8);
        if (s.contains("blinkit")) return "https://blinkit.com/s/?q=" + query;
        if (s.contains("swiggy") || s.contains("instamart")) return "https://www.swiggy.com/instamart/search?query=" + query;
        if (s.contains("zepto")) return "https://www.zepto.com/search?query=" + query;
        if (s.contains("amazon")) return "https://www.amazon.in/s?k=" + query;
        if (s.contains("flipkart")) return "https://www.flipkart.com/search?q=" + query;
        if (s.contains("bigbasket")) return "https://www.bigbasket.com/ps/?q=" + query;
        return "https://www.google.com/search?q=" + encodedProduct;
    }

    private String extractJsonArray(String text) {
        if (text == null) return "[]";
        String clean = text.trim();
        if (clean.contains("```json")) {
            clean = clean.substring(clean.indexOf("```json") + 7);
        } else if (clean.contains("```")) {
            clean = clean.substring(clean.indexOf("```") + 3);
        }
        if (clean.contains("```")) {
            clean = clean.substring(0, clean.lastIndexOf("```"));
        }
        clean = clean.trim();
        int start = clean.indexOf("[");
        int end = clean.lastIndexOf("]");
        if (start != -1 && end != -1 && end > start) {
            return clean.substring(start, end + 1);
        }
        return "[]";
    }

    private List<PriceOptionDto> generateFallbackOffers(String product) {
        String encoded = java.net.URLEncoder.encode(product, java.nio.charset.StandardCharsets.UTF_8);
        String img = resolveProductImageUrl(product, List.of());
        String lower = product.toLowerCase();

        List<PriceOptionDto> list = new ArrayList<>();

        if (lower.contains("bread") || lower.contains("pav") || lower.contains("bun")) {
            list.add(new PriceOptionDto("Blinkit", 45.0, "Harvest Gold 100% Atta Whole Wheat Bread (450g)", "https://blinkit.com/s/?q=" + encoded, 4.7, true, true, img));
            list.add(new PriceOptionDto("Swiggy Instamart", 48.0, "Britannia 100% Whole Wheat Bread (450g)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.6, true, false, img));
            list.add(new PriceOptionDto("Zepto", 46.0, "Modern 100% Whole Wheat Bread (400g)", "https://www.zepto.com/search?query=" + encoded, 4.7, true, false, img));
            list.add(new PriceOptionDto("BigBasket", 50.0, "Fresho Whole Wheat Bread (400g)", "https://www.bigbasket.com/ps/?q=" + encoded, 4.5, true, false, img));
        } else if (lower.contains("oil") || lower.contains("cooking oil") || lower.contains("sunflower") || lower.contains("mustard")) {
            list.add(new PriceOptionDto("Blinkit", 185.0, "Fortune Sunlite Refined Sunflower Oil (1L Pouch)", "https://blinkit.com/s/?q=" + encoded, 4.7, true, true, img));
            list.add(new PriceOptionDto("Swiggy Instamart", 195.0, "Saffola Gold Refined Cooking Oil (1L Pouch)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.6, true, false, img));
            list.add(new PriceOptionDto("Zepto", 189.0, "Dhara Health Refined Sunflower Oil (1L)", "https://www.zepto.com/search?query=" + encoded, 4.8, true, false, img));
            list.add(new PriceOptionDto("Amazon India", 447.0, "LB RAY Cooking Spray Rice Bran Oil / Saffola Oil (1L)", "https://www.amazon.in/s?k=" + encoded, 4.3, true, false, img));
            list.add(new PriceOptionDto("BigBasket", 182.0, "Freedom Refined Sunflower Oil (1L Pouch)", "https://www.bigbasket.com/ps/?q=" + encoded, 4.5, true, false, img));
        } else if (lower.contains("milk") || lower.contains("amul") || lower.contains("dairy")) {
            list.add(new PriceOptionDto("Blinkit", 66.0, "Amul Taaza Toned Fresh Milk (1L)", "https://blinkit.com/s/?q=" + encoded, 4.8, true, true, img));
            list.add(new PriceOptionDto("Swiggy Instamart", 68.0, "Nandini GoodLife Cow Milk (1L)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.7, true, false, img));
            list.add(new PriceOptionDto("Zepto", 66.0, "Mother Dairy Full Cream Milk (1L)", "https://www.zepto.com/search?query=" + encoded, 4.8, true, false, img));
            list.add(new PriceOptionDto("Amazon India", 72.0, "Amul Taaza Homogenised Toned Milk (1L Pack)", "https://www.amazon.in/s?k=" + encoded, 4.5, true, false, img));
        } else if (lower.contains("atta") || lower.contains("flour") || lower.contains("wheat")) {
            list.add(new PriceOptionDto("Blinkit", 245.0, "Aashirvaad Shuddh Whole Wheat Atta (5kg)", "https://blinkit.com/s/?q=" + encoded, 4.8, true, false, img));
            list.add(new PriceOptionDto("Swiggy Instamart", 252.0, "Fortune Chakki Fresh Atta (5kg)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.6, true, false, img));
            list.add(new PriceOptionDto("Zepto", 242.0, "Pillsbury Chakki Fresh Atta (5kg)", "https://www.zepto.com/search?query=" + encoded, 4.7, true, false, img));
            list.add(new PriceOptionDto("Amazon India", 238.0, "Aashirvaad Select Premium Shuddh Atta (5kg)", "https://www.amazon.in/s?k=" + encoded, 4.6, true, true, img));
        } else if (lower.contains("rice") || lower.contains("basmati")) {
            list.add(new PriceOptionDto("Amazon India", 365.0, "Daawat Rozana Gold Basmati Rice (5kg)", "https://www.amazon.in/s?k=" + encoded, 4.5, true, true, img));
            list.add(new PriceOptionDto("Blinkit", 385.0, "India Gate Super Basmati Rice (5kg)", "https://blinkit.com/s/?q=" + encoded, 4.7, true, false, img));
            list.add(new PriceOptionDto("Swiggy Instamart", 395.0, "Fortune Everyday Basmati Rice (5kg)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.6, true, false, img));
            list.add(new PriceOptionDto("Zepto", 379.0, "Kohinoor Super Silver Basmati Rice (5kg)", "https://www.zepto.com/search?query=" + encoded, 4.8, true, false, img));
        } else if (lower.contains("egg") || lower.contains("eggs")) {
            list.add(new PriceOptionDto("Blinkit", 48.0, "Farm Fresh White Eggs (6 pcs)", "https://blinkit.com/s/?q=" + encoded, 4.7, true, true, img));
            list.add(new PriceOptionDto("Swiggy Instamart", 52.0, "Eggoz Brown Farm Fresh Eggs (6 pcs)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.6, true, false, img));
            list.add(new PriceOptionDto("Zepto", 49.0, "Fresh Brown Farm Eggs (6 pcs)", "https://www.zepto.com/search?query=" + encoded, 4.8, true, false, img));
            list.add(new PriceOptionDto("Amazon India", 55.0, "Abhi Eggs Farm Fresh White Eggs (6 pcs)", "https://www.amazon.in/s?k=" + encoded, 4.4, true, false, img));
        } else if (lower.contains("tea") || lower.contains("chai")) {
            list.add(new PriceOptionDto("Amazon India", 205.0, "Taj Mahal Premium Tea (500g)", "https://www.amazon.in/s?k=" + encoded, 4.6, true, true, img));
            list.add(new PriceOptionDto("Blinkit", 210.0, "Tata Tea Gold Premium Tea (500g)", "https://blinkit.com/s/?q=" + encoded, 4.8, true, false, img));
            list.add(new PriceOptionDto("Swiggy Instamart", 218.0, "Red Label Natural Care Tea (500g)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.5, true, false, img));
            list.add(new PriceOptionDto("Zepto", 215.0, "Society Tea Powder (500g)", "https://www.zepto.com/search?query=" + encoded, 4.7, true, false, img));
        } else {
            int hash = Math.abs(product.hashCode());
            double basePrice = 120.0 + (hash % 180);
            list.add(new PriceOptionDto("Blinkit", Math.round(basePrice * 100.0) / 100.0, product + " (Fresh Pack)", "https://blinkit.com/s/?q=" + encoded, 4.6, true, false, img));
            list.add(new PriceOptionDto("Swiggy Instamart", Math.round((basePrice + 5) * 100.0) / 100.0, product + " (Standard)", "https://www.swiggy.com/instamart/search?query=" + encoded, 4.5, true, false, img));
            list.add(new PriceOptionDto("Zepto", Math.round((basePrice + 2) * 100.0) / 100.0, product + " (Express)", "https://www.zepto.com/search?query=" + encoded, 4.7, true, false, img));
            list.add(new PriceOptionDto("Amazon India", Math.round(Math.max(basePrice - 4, 40) * 100.0) / 100.0, product + " Premium", "https://www.amazon.in/s?k=" + encoded, 4.4, true, true, img));
        }

        return list;
    }

    private String resolveProductImageUrl(String product, List<PriceOptionDto> options) {
        if (options != null) {
            for (PriceOptionDto opt : options) {
                if (opt.getImageUrl() != null && !opt.getImageUrl().isBlank() && opt.getImageUrl().startsWith("http")) {
                    return opt.getImageUrl();
                }
            }
        }
        String lower = product.toLowerCase();
        if (lower.contains("oil") || lower.contains("cooking") || lower.contains("sunflower") || lower.contains("mustard")) {
            return "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=400&q=80";
        }
        if (lower.contains("milk") || lower.contains("dairy") || lower.contains("paneer") || lower.contains("curd") || lower.contains("amul")) {
            return "https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=400&q=80";
        }
        if (lower.contains("bread") || lower.contains("toast") || lower.contains("bun") || lower.contains("bakery")) {
            return "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=80";
        }
        if (lower.contains("egg")) {
            return "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=400&q=80";
        }
        if (lower.contains("apple") || lower.contains("banana") || lower.contains("fruit") || lower.contains("mango") || lower.contains("orange")) {
            return "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=400&q=80";
        }
        if (lower.contains("coffee") || lower.contains("tea") || lower.contains("chai") || lower.contains("beverage")) {
            return "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=400&q=80";
        }
        if (lower.contains("rice") || lower.contains("atta") || lower.contains("flour") || lower.contains("dal") || lower.contains("pulse")) {
            return "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=400&q=80";
        }
        if (lower.contains("chip") || lower.contains("snack") || lower.contains("biscuit") || lower.contains("cookie") || lower.contains("chocolate")) {
            return "https://images.unsplash.com/photo-1599490659213-e2b9527bd087?auto=format&fit=crop&w=400&q=80";
        }
        return "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80";
    }

    public BasketOptimizationResponse optimizeBasket(List<ProductCompareResponse> products) {
        if (products == null || products.isEmpty()) {
            return new BasketOptimizationResponse("WHOLE_CART", "No Products to Optimize", "Add products to compare whole cart vs split order.", 0.0, null, List.of(), null);
        }

        List<ProductCompareResponse> validProducts = products.stream()
                .filter(p -> p != null && p.getOptions() != null && !p.getOptions().isEmpty())
                .collect(Collectors.toList());

        if (validProducts.isEmpty()) {
            return new BasketOptimizationResponse("WHOLE_CART", "No Store Pricing Available", "Could not find pricing options for the specified items.", 0.0, null, List.of(), null);
        }

        int totalProducts = validProducts.size();

        Set<String> storeNames = new LinkedHashSet<>();
        List<String> canonicalStores = List.of("Zepto", "Blinkit", "Swiggy Instamart", "Amazon India", "Flipkart", "BigBasket");
        storeNames.addAll(canonicalStores);

        for (ProductCompareResponse prod : validProducts) {
            for (PriceOptionDto opt : prod.getOptions()) {
                if (opt != null && opt.getSite() != null && !opt.getSite().isBlank()) {
                    storeNames.add(opt.getSite().trim());
                }
            }
        }

        List<StoreBasketDto> allSingleStores = new ArrayList<>();

        for (String storeName : storeNames) {
            List<PriceOptionDto> matchedItems = new ArrayList<>();
            List<String> missingProductNames = new ArrayList<>();
            double subtotal = 0.0;

            for (ProductCompareResponse prod : validProducts) {
                PriceOptionDto match = prod.getOptions().stream()
                        .filter(opt -> opt != null && opt.getSite() != null && opt.getSite().trim().equalsIgnoreCase(storeName))
                        .findFirst()
                        .orElse(null);

                if (match != null && match.getPrice() > 0) {
                    matchedItems.add(match);
                    subtotal += match.getPrice();
                } else {
                    missingProductNames.add(prod.getProductName());
                }
            }

            if (!matchedItems.isEmpty()) {
                int itemsAvailable = matchedItems.size();
                boolean isComplete = (itemsAvailable == totalProducts);
                double deliveryFee = (subtotal >= 199.0 || subtotal == 0) ? 0.0 : 25.0;
                double platformFee = (subtotal > 0) ? 5.0 : 0.0;
                double totalCost = round(subtotal + deliveryFee + platformFee);

                allSingleStores.add(new StoreBasketDto(
                        storeName,
                        itemsAvailable,
                        totalProducts,
                        round(subtotal),
                        deliveryFee,
                        platformFee,
                        totalCost,
                        isComplete,
                        matchedItems,
                        missingProductNames
                ));
            }
        }

        allSingleStores.sort((a, b) -> {
            if (a.getIsCompleteCoverage() != b.getIsCompleteCoverage()) {
                return Boolean.compare(b.getIsCompleteCoverage(), a.getIsCompleteCoverage());
            }
            if (a.getItemsAvailable() != b.getItemsAvailable()) {
                return Integer.compare(b.getItemsAvailable(), a.getItemsAvailable());
            }
            return Double.compare(a.getTotalCost(), b.getTotalCost());
        });

        StoreBasketDto bestSingleStore = allSingleStores.isEmpty() ? null : allSingleStores.get(0);

        Map<String, List<PriceOptionDto>> storeBucketsMap = new LinkedHashMap<>();
        for (ProductCompareResponse prod : validProducts) {
            PriceOptionDto cheapest = prod.getOptions().stream()
                    .filter(opt -> opt != null && opt.getPrice() > 0)
                    .min(Comparator.comparingDouble(PriceOptionDto::getPrice))
                    .orElse(null);

            if (cheapest != null) {
                String store = cheapest.getSite() != null ? cheapest.getSite().trim() : "Store";
                storeBucketsMap.computeIfAbsent(store, k -> new ArrayList<>()).add(cheapest);
            }
        }

        List<SplitStoreBucketDto> splitBuckets = new ArrayList<>();
        double splitItemsSubtotal = 0.0;
        double splitDeliveryFees = 0.0;
        double splitPlatformFees = 0.0;

        for (Map.Entry<String, List<PriceOptionDto>> entry : storeBucketsMap.entrySet()) {
            String bucketStore = entry.getKey();
            List<PriceOptionDto> bucketItems = entry.getValue();
            double bucketSubtotal = bucketItems.stream().mapToDouble(PriceOptionDto::getPrice).sum();
            double bucketDelivery = (bucketSubtotal >= 199.0 || bucketSubtotal == 0) ? 0.0 : 25.0;
            double bucketPlatform = 5.0;
            double bucketTotal = round(bucketSubtotal + bucketDelivery + bucketPlatform);

            splitItemsSubtotal += bucketSubtotal;
            splitDeliveryFees += bucketDelivery;
            splitPlatformFees += bucketPlatform;

            splitBuckets.add(new SplitStoreBucketDto(
                    bucketStore,
                    bucketItems.size(),
                    round(bucketSubtotal),
                    bucketDelivery,
                    bucketPlatform,
                    bucketTotal,
                    bucketItems
            ));
        }

        double splitGrandTotal = round(splitItemsSubtotal + splitDeliveryFees + splitPlatformFees);
        SplitBasketDto splitStrategy = new SplitBasketDto(
                splitBuckets.size(),
                totalProducts,
                round(splitItemsSubtotal),
                round(splitDeliveryFees),
                round(splitPlatformFees),
                splitGrandTotal,
                splitBuckets
        );

        String recommendedStrategy;
        String recommendationTitle;
        String recommendationReason;
        double netSavings;

        if (bestSingleStore != null && bestSingleStore.getIsCompleteCoverage()) {
            if (splitGrandTotal < bestSingleStore.getTotalCost() - 1.0) {
                recommendedStrategy = "SPLIT_ORDER";
                netSavings = round(bestSingleStore.getTotalCost() - splitGrandTotal);
                recommendationTitle = "Split Order Wins! (Max Savings)";
                recommendationReason = String.format(
                        "Splitting your %d items across %d stores saves you ₹%.0f net, even after accounting for ₹%.0f in delivery & platform fees.",
                        totalProducts, splitStrategy.getTotalStores(), netSavings, splitDeliveryFees + splitPlatformFees);
            } else {
                recommendedStrategy = "WHOLE_CART";
                netSavings = round(splitGrandTotal - bestSingleStore.getTotalCost());
                recommendationTitle = "All-in-One Cart Wins!";
                recommendationReason = String.format(
                        "Buying all %d items on %s saves you ₹%.0f compared to splitting across stores because you avoid extra delivery and platform fees.",
                        totalProducts, bestSingleStore.getStore(), netSavings);
            }
        } else {
            recommendedStrategy = "SPLIT_ORDER";
            netSavings = 0.0;
            recommendationTitle = "Split Order Required";
            recommendationReason = "No single platform currently has 100% of your items. Splitting across stores ensures complete cart fulfillment.";
        }

        return new BasketOptimizationResponse(
                recommendedStrategy,
                recommendationTitle,
                recommendationReason,
                netSavings,
                bestSingleStore,
                allSingleStores,
                splitStrategy
        );
    }

    private double round(double val) {
        return Math.round(val * 100.0) / 100.0;
    }
}
