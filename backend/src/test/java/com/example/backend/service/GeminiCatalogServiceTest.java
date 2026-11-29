package com.example.backend.service;

import com.example.backend.dto.PhotoScanResponse;
import com.example.backend.dto.ScannedGroceryItemDto;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GeminiCatalogServiceTest {

    @Test
    @DisplayName("identifyGroceryItemsFromImage: Returns validation note on empty image")
    void testIdentifyFromImage_EmptyBytes() {
        GeminiCatalogService service = new GeminiCatalogService(RestClient.create(), "test-key", "gemini-2.5-flash");

        PhotoScanResponse response = service.identifyGroceryItemsFromImage(new byte[0], "image/jpeg", "empty.jpg");

        assertNotNull(response);
        assertTrue(response.getItems().isEmpty());
        assertEquals("", response.getSuggestedQuery());
        assertEquals("VALIDATION", response.getSource());
    }

    @Test
    @DisplayName("identifyGroceryItemsFromImage: Uses filename fallback when API key is missing")
    void testIdentifyFromImage_FilenameFallbackWhenNoApiKey() {
        GeminiCatalogService service = new GeminiCatalogService(RestClient.create(), "", "gemini-2.5-flash");

        PhotoScanResponse response = service.identifyGroceryItemsFromImage(
                "fake-image-bytes".getBytes(StandardCharsets.UTF_8),
                "image/jpeg",
                "amul-taaza-milk-1l.jpg"
        );

        assertNotNull(response);
        assertEquals("FALLBACK", response.getSource());
        assertEquals(1, response.getItems().size());
        assertEquals("Amul Taaza Milk 1l", response.getItems().get(0).getName());
        assertEquals("Amul", response.getItems().get(0).getBrand());
        assertEquals("DAIRY", response.getItems().get(0).getCategory());
        assertEquals("Amul Taaza Milk 1l", response.getSuggestedQuery());
    }

    @Test
    @DisplayName("identifyGroceryItemsFromImage: Calls Gemini Vision inlineData endpoint and parses items + barcode")
    void testIdentifyFromImage_GeminiVisionSuccess() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        GeminiCatalogService service = new GeminiCatalogService(builder.build(), "secret-api-key", "gemini-2.5-flash");

        String geminiJson = """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          {
                            "text": "[{\\"name\\": \\"Amul Gold Full Cream Milk 1L\\", \\"brand\\": \\"Amul\\", \\"category\\": \\"dairy\\", \\"quantityOrSize\\": \\"1L\\", \\"barcode\\": \\"8901262010016\\", \\"confidence\\": 0.96}, {\\"name\\": \\"Whole Wheat Bread\\", \\"brand\\": \\"Britannia\\", \\"category\\": \\"bakery\\", \\"quantityOrSize\\": \\"400g\\", \\"barcode\\": \\"\\", \\"confidence\\": 0.89}]"
                          }
                        ]
                      }
                    }
                  ]
                }
                """;

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "secret-api-key"))
                .andExpect(jsonPath("$.contents[0].parts[1].inlineData.mimeType").value("image/png"))
                .andExpect(jsonPath("$.contents[0].parts[1].inlineData.data").exists())
                .andRespond(withSuccess(geminiJson, MediaType.APPLICATION_JSON));

        PhotoScanResponse response = service.identifyGroceryItemsFromImage(
                new byte[]{1, 2, 3, 4},
                "image/png",
                "kitchen-counter.png"
        );

        server.verify();
        assertNotNull(response);
        assertEquals("GEMINI_VISION", response.getSource());
        assertNull(response.getNote());
        assertEquals(2, response.getItems().size());

        ScannedGroceryItemDto first = response.getItems().get(0);
        assertEquals("Amul Gold Full Cream Milk 1L", first.getName());
        assertEquals("Amul", first.getBrand());
        assertEquals("DAIRY", first.getCategory());
        assertEquals("8901262010016", first.getBarcode());
        assertEquals(0.96, first.getConfidence(), 0.001);

        assertEquals("Amul Gold Full Cream Milk 1L, Britannia Whole Wheat Bread", response.getSuggestedQuery());
    }

    @Test
    @DisplayName("parseVisionResponse: Handles markdown-fenced JSON arrays cleanly")
    void testParseVisionResponse_WithMarkdownFences() throws Exception {
        GeminiCatalogService service = new GeminiCatalogService(RestClient.create(), "key", "gemini-2.5-flash");
        String wrapped = """
                {
                  "candidates": [{
                    "content": {
                      "parts": [{
                        "text": "```json\\n[{\\"name\\": \\"Tata Salt 1kg\\", \\"brand\\": \\"Tata\\", \\"category\\": \\"spices\\"}]\\n```"
                      }]
                    }
                  }]
                }
                """;

        List<ScannedGroceryItemDto> items = service.parseVisionResponse(wrapped);
        assertEquals(1, items.size());
        assertEquals("Tata Salt 1kg", items.get(0).getName());
        assertEquals("SPICES", items.get(0).getCategory());
    }
}
