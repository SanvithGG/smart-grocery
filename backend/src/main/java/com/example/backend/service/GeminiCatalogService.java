package com.example.backend.service;

import com.example.backend.dto.CatalogItemResponse;
import com.example.backend.dto.PhotoScanResponse;
import com.example.backend.dto.ScannedGroceryItemDto;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class GeminiCatalogService {

    private static final String GEMINI_API_URL_TEMPLATE =
            "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent";

    private static final Set<String> SUPPORTED_IMAGE_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/gif"
    );

    private static final Map<String, String> KEYWORD_CATEGORIES = Map.ofEntries(
            Map.entry("milk", "DAIRY"),
            Map.entry("amul", "DAIRY"),
            Map.entry("paneer", "DAIRY"),
            Map.entry("butter", "DAIRY"),
            Map.entry("cheese", "DAIRY"),
            Map.entry("curd", "DAIRY"),
            Map.entry("bread", "BAKERY"),
            Map.entry("egg", "DAIRY"),
            Map.entry("rice", "PANTRY"),
            Map.entry("atta", "PANTRY"),
            Map.entry("flour", "PANTRY"),
            Map.entry("oil", "PANTRY"),
            Map.entry("dal", "PANTRY"),
            Map.entry("sugar", "PANTRY"),
            Map.entry("salt", "SPICES"),
            Map.entry("maggi", "PANTRY"),
            Map.entry("noodles", "PANTRY"),
            Map.entry("pasta", "PANTRY"),
            Map.entry("tea", "BEVERAGES"),
            Map.entry("coffee", "BEVERAGES"),
            Map.entry("juice", "BEVERAGES"),
            Map.entry("biscuit", "SNACKS"),
            Map.entry("chips", "SNACKS"),
            Map.entry("chocolate", "SNACKS"),
            Map.entry("apple", "PRODUCE"),
            Map.entry("banana", "PRODUCE"),
            Map.entry("tomato", "PRODUCE"),
            Map.entry("onion", "PRODUCE"),
            Map.entry("potato", "PRODUCE")
    );

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    @Autowired
    public GeminiCatalogService(
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String model
    ) {
        this(RestClient.create(), apiKey, model);
    }

    GeminiCatalogService(RestClient restClient, String apiKey, String model) {
        this.restClient = restClient;
        this.apiKey = apiKey;
        this.model = model;
    }

    public List<CatalogItemResponse> getCatalogSuggestions(String category, String search) {
        if (apiKey == null || apiKey.isBlank()) {
            return List.of();
        }

        if ((category == null || category.isBlank()) && (search == null || search.isBlank())) {
            return List.of();
        }

        try {
            String responseBody = restClient.post()
                    .uri(String.format(GEMINI_API_URL_TEMPLATE, model))
                    .header("x-goog-api-key", apiKey)
                    .body(buildRequestBody(category, search))
                    .retrieve()
                    .body(String.class);

            return parseSuggestions(responseBody);
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public List<CatalogItemResponse> parseRecipeIngredients(String recipeText) {
        if (apiKey == null || apiKey.isBlank() || recipeText == null || recipeText.isBlank()) {
            return List.of();
        }

        try {
            String responseBody = restClient.post()
                    .uri(String.format(GEMINI_API_URL_TEMPLATE, model))
                    .header("x-goog-api-key", apiKey)
                    .body(buildRecipeRequestBody(recipeText))
                    .retrieve()
                    .body(String.class);

            return parseSuggestions(responseBody);
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private Map<String, Object> buildRequestBody(String category, String search) {
        String prompt = """
                Return a JSON array of grocery catalog suggestions for a home grocery app.
                Each array item must be an object with exactly these string fields: "name", "category".
                Use practical grocery products only. No markdown. No explanation.
                Prefer normal supermarket items.
                Category filter: %s
                Search query: %s
                Return 8 to 12 items.
                """.formatted(
                valueOrAny(category),
                valueOrAny(search)
        );

        return Map.of(
                "contents", List.of(
                        Map.of(
                                "parts", List.of(
                                        Map.of("text", prompt)
                                )
                        )
                ),
                "generationConfig", Map.of(
                        "temperature", 0.2,
                        "responseMimeType", "application/json"
                )
        );
    }

    private Map<String, Object> buildRecipeRequestBody(String recipeText) {
        String prompt = """
                Extract the grocery ingredients from the following recipe text.
                Return a JSON array of grocery catalog items.
                Each array item must be an object with exactly these string fields: "name", "category".
                Category should be one of common supermarket aisles (e.g. PRODUCE, DAIRY, BAKERY, MEAT, PANTRY, SPICES).
                Do not include quantities in the name, just the base ingredient name.
                Use practical grocery products only. No markdown. No explanation.
                Recipe:
                %s
                """.formatted(recipeText);

        return Map.of(
                "contents", List.of(
                        Map.of(
                                "parts", List.of(
                                        Map.of("text", prompt)
                                )
                        )
                ),
                "generationConfig", Map.of(
                        "temperature", 0.1,
                        "responseMimeType", "application/json"
                )
        );
    }

    private List<CatalogItemResponse> parseSuggestions(String responseBody) throws Exception {
        JsonNode root = objectMapper.readTree(responseBody);
        JsonNode textNode = root.path("candidates").path(0).path("content").path("parts").path(0).path("text");

        if (textNode.isMissingNode() || textNode.asText().isBlank()) {
            return List.of();
        }

        List<CatalogItemResponse> suggestions = objectMapper.readValue(
                textNode.asText(),
                new TypeReference<List<CatalogItemResponse>>() {
                }
        );

        return suggestions.stream()
                .filter(Objects::nonNull)
                .filter(item -> item.getName() != null && !item.getName().isBlank())
                .filter(item -> item.getCategory() != null && !item.getCategory().isBlank())
                .map(item -> new CatalogItemResponse(item.getName().trim(), item.getCategory().trim(), "GEMINI"))
                .toList();
    }

    public PhotoScanResponse identifyGroceryItemsFromImage(byte[] imageBytes, String mimeType, String originalFilename) {
        if (imageBytes == null || imageBytes.length == 0) {
            return new PhotoScanResponse(List.of(), "", "VALIDATION", "No image data was provided.");
        }

        if (apiKey == null || apiKey.isBlank()) {
            return buildFallbackScanResponse(
                    originalFilename,
                    "Gemini Vision API key is not configured. Upload a product photo with a descriptive name or configure GEMINI_API_KEY."
            );
        }

        String resolvedMimeType = resolveImageMimeType(mimeType, originalFilename);
        String base64Image = Base64.getEncoder().encodeToString(imageBytes);

        try {
            String responseBody = restClient.post()
                    .uri(String.format(GEMINI_API_URL_TEMPLATE, model))
                    .header("x-goog-api-key", apiKey)
                    .body(buildVisionRequestBody(base64Image, resolvedMimeType))
                    .retrieve()
                    .body(String.class);

            List<ScannedGroceryItemDto> detected = parseVisionResponse(responseBody);
            if (detected.isEmpty()) {
                return new PhotoScanResponse(
                        List.of(),
                        "",
                        "GEMINI_VISION",
                        "No grocery product or barcode could be clearly identified. Try a closer, well-lit photo."
                );
            }

            String suggestedQuery = buildSuggestedQuery(detected);
            return new PhotoScanResponse(detected, suggestedQuery, "GEMINI_VISION", null);
        } catch (Exception ex) {
            return buildFallbackScanResponse(
                    originalFilename,
                    "Could not analyze the image with Gemini Vision right now. Please try again or type the product name."
            );
        }
    }

    private Map<String, Object> buildVisionRequestBody(String base64Image, String mimeType) {
        String prompt = """
                You are a grocery and barcode vision assistant for an Indian smart grocery app.
                Inspect the uploaded image (which may show a grocery product package, barcode/EAN/UPC label, kitchen shelf, fridge, or pantry counter).
                Identify up to 5 distinct grocery items clearly visible in the image.
                Return ONLY a strict JSON array (no markdown, no code fences, no explanation).
                Each array item must be an object with these fields:
                - "name": concise searchable grocery product name including brand and pack size if visible (e.g. "Amul Taaza Toned Milk 1L", "Aashirvaad Shuddh Chakki Atta 5kg")
                - "brand": brand name if visible or recognizable, otherwise ""
                - "category": one of PRODUCE, DAIRY, BAKERY, MEAT, PANTRY, BEVERAGES, SNACKS, SPICES, HOUSEHOLD
                - "quantityOrSize": pack size or weight if visible (e.g. "1L", "500g", "6 pcs"), otherwise ""
                - "barcode": numeric barcode/EAN/UPC string if clearly readable in the photo, otherwise ""
                - "confidence": decimal confidence score between 0.0 and 1.0
                If no grocery item or barcode is identifiable, return [].
                """;

        return Map.of(
                "contents", List.of(
                        Map.of(
                                "parts", List.of(
                                        Map.of("text", prompt),
                                        Map.of(
                                                "inlineData", Map.of(
                                                        "mimeType", mimeType,
                                                        "data", base64Image
                                                )
                                        )
                                )
                        )
                ),
                "generationConfig", Map.of(
                        "temperature", 0.1,
                        "responseMimeType", "application/json"
                )
        );
    }

    List<ScannedGroceryItemDto> parseVisionResponse(String responseBody) throws Exception {
        if (responseBody == null || responseBody.isBlank()) {
            return List.of();
        }

        JsonNode root = objectMapper.readTree(responseBody);
        JsonNode textNode = root.path("candidates").path(0).path("content").path("parts").path(0).path("text");
        if (textNode.isMissingNode() || textNode.asText().isBlank()) {
            return List.of();
        }

        String rawText = stripCodeFences(textNode.asText());
        JsonNode parsedNode = objectMapper.readTree(rawText);
        if (parsedNode.isObject() && parsedNode.has("items")) {
            parsedNode = parsedNode.get("items");
        }
        if (!parsedNode.isArray()) {
            return List.of();
        }

        List<ScannedGroceryItemDto> items = new ArrayList<>();
        for (JsonNode node : parsedNode) {
            if (node == null || !node.isObject()) {
                continue;
            }
            String name = trimOrEmpty(node.path("name").asText(""));
            if (name.isEmpty()) {
                continue;
            }
            String brand = trimOrEmpty(node.path("brand").asText(""));
            String category = trimOrEmpty(node.path("category").asText("PANTRY")).toUpperCase(Locale.ROOT);
            String quantityOrSize = trimOrEmpty(node.path("quantityOrSize").asText(""));
            String barcode = trimOrEmpty(node.path("barcode").asText(""));
            Double confidence = node.has("confidence") && node.get("confidence").isNumber()
                    ? Math.max(0.0, Math.min(1.0, node.get("confidence").asDouble()))
                    : 0.85;

            items.add(new ScannedGroceryItemDto(name, brand, category, quantityOrSize, barcode, confidence));
            if (items.size() >= 5) {
                break;
            }
        }
        return items;
    }

    private String buildSuggestedQuery(List<ScannedGroceryItemDto> items) {
        Set<String> queries = new LinkedHashSet<>();
        for (ScannedGroceryItemDto item : items) {
            String name = trimOrEmpty(item.getName());
            String brand = trimOrEmpty(item.getBrand());
            if (name.isEmpty()) {
                continue;
            }
            if (!brand.isEmpty() && !name.toLowerCase(Locale.ROOT).contains(brand.toLowerCase(Locale.ROOT))) {
                queries.add(brand + " " + name);
            } else {
                queries.add(name);
            }
        }
        return String.join(", ", queries);
    }

    private PhotoScanResponse buildFallbackScanResponse(String originalFilename, String fallbackNote) {
        if (originalFilename != null && !originalFilename.isBlank()) {
            String baseName = originalFilename;
            int dotIdx = baseName.lastIndexOf('.');
            if (dotIdx > 0) {
                baseName = baseName.substring(0, dotIdx);
            }
            String cleaned = baseName.replaceAll("[-_]+", " ").replaceAll("\\s+", " ").trim();
            String lower = cleaned.toLowerCase(Locale.ROOT);

            String matchedCategory = null;
            for (Map.Entry<String, String> entry : KEYWORD_CATEGORIES.entrySet()) {
                if (lower.contains(entry.getKey())) {
                    matchedCategory = entry.getValue();
                    break;
                }
            }

            if (matchedCategory != null && !cleaned.isBlank()) {
                String formattedName = ArraysToTitleCase(cleaned);
                String brand = lower.contains("amul") ? "Amul"
                        : lower.contains("tata") ? "Tata"
                        : lower.contains("aashirvaad") ? "Aashirvaad"
                        : lower.contains("maggi") ? "Maggi"
                        : "";
                ScannedGroceryItemDto fallbackItem = new ScannedGroceryItemDto(
                        formattedName,
                        brand,
                        matchedCategory,
                        "",
                        "",
                        0.65
                );
                return new PhotoScanResponse(
                        List.of(fallbackItem),
                        formattedName,
                        "FALLBACK",
                        "Identified from image label while Gemini Vision is offline."
                );
            }
        }

        return new PhotoScanResponse(List.of(), "", "FALLBACK", fallbackNote);
    }

    private String resolveImageMimeType(String mimeType, String originalFilename) {
        if (mimeType != null) {
            String normalized = mimeType.trim().toLowerCase(Locale.ROOT);
            if ("image/jpg".equals(normalized)) {
                return "image/jpeg";
            }
            if (SUPPORTED_IMAGE_TYPES.contains(normalized)) {
                return normalized;
            }
        }

        if (originalFilename != null) {
            String lower = originalFilename.toLowerCase(Locale.ROOT);
            if (lower.endsWith(".png")) return "image/png";
            if (lower.endsWith(".webp")) return "image/webp";
            if (lower.endsWith(".heic")) return "image/heic";
            if (lower.endsWith(".heif")) return "image/heif";
            if (lower.endsWith(".gif")) return "image/gif";
        }
        return "image/jpeg";
    }

    private String stripCodeFences(String text) {
        String clean = text == null ? "" : text.trim();
        if (clean.startsWith("```json")) {
            clean = clean.substring(7);
        } else if (clean.startsWith("```")) {
            clean = clean.substring(3);
        }
        if (clean.endsWith("```")) {
            clean = clean.substring(0, clean.length() - 3);
        }
        return clean.trim();
    }

    private String trimOrEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private String ArraysToTitleCase(String text) {
        String[] words = text.split("\\s+");
        return java.util.Arrays.stream(words)
                .filter(w -> !w.isBlank())
                .map(w -> Character.toUpperCase(w.charAt(0)) + w.substring(1).toLowerCase(Locale.ROOT))
                .collect(Collectors.joining(" "));
    }

    private String valueOrAny(String value) {
        return value == null || value.isBlank() ? "any" : value.trim();
    }
}
