package com.example.backend.controller;

import com.example.backend.dto.CompareRequest;
import com.example.backend.dto.PriceAlertRequest;
import com.example.backend.dto.PriceAlertResponse;
import com.example.backend.dto.PriceTrendDto;
import com.example.backend.dto.ProductCompareResponse;
import com.example.backend.repository.SellerOrderRepository;
import com.example.backend.service.GeminiCatalogService;
import com.example.backend.service.GeminiPriceCompareService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PriceCompareControllerTest {

    @Mock
    private GeminiPriceCompareService priceCompareService;

    @Mock
    private GeminiCatalogService catalogService;

    @Mock
    private SellerOrderRepository sellerOrderRepository;

    @InjectMocks
    private PriceCompareController controller;

    @Test
    void comparePricesPassesForceRefreshFlag() {
        CompareRequest request = new CompareRequest(null, List.of("Amul Milk 1L"), "560038", "Indiranagar, Bangalore");
        request.setForceRefresh(true);

        List<ProductCompareResponse> expected = List.of(new ProductCompareResponse("Amul Milk 1L", List.of()));
        when(priceCompareService.comparePrices(List.of("Amul Milk 1L"), "560038", "Indiranagar, Bangalore", true))
                .thenReturn(expected);

        List<ProductCompareResponse> result = controller.comparePrices(request);

        assertEquals(expected, result);
        verify(priceCompareService).comparePrices(List.of("Amul Milk 1L"), "560038", "Indiranagar, Bangalore", true);
    }

    @Test
    void getPriceHistoryDelegatesToService() {
        PriceTrendDto expected = new PriceTrendDto(66.0, 66.0, 72.0, 68.0, -2.0, -2.9, true, "DOWN", "Lowest recorded!", 4, List.of());
        when(priceCompareService.getPriceTrend("Amul Milk 1L", "560038")).thenReturn(expected);

        PriceTrendDto result = controller.getPriceHistory("Amul Milk 1L", "560038");

        assertEquals(expected, result);
        verify(priceCompareService).getPriceTrend("Amul Milk 1L", "560038");
    }

    @Test
    void getPriceAlertsDelegatesToService() {
        PriceAlertResponse alert = new PriceAlertResponse();
        alert.setProductQuery("Amul Milk 1L");
        when(priceCompareService.getActiveAlerts()).thenReturn(List.of(alert));

        List<PriceAlertResponse> result = controller.getPriceAlerts();

        assertEquals(1, result.size());
        assertEquals("Amul Milk 1L", result.get(0).getProductQuery());
        verify(priceCompareService).getActiveAlerts();
    }

    @Test
    void createPriceAlertRejectsBlankProduct() {
        ResponseEntity<?> response = controller.createPriceAlert(new PriceAlertRequest("   ", "560038", "Bangalore", 65.0, 66.0, "Blinkit"));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        verifyNoInteractions(priceCompareService);
    }

    @Test
    void createPriceAlertDelegatesToService() {
        PriceAlertRequest request = new PriceAlertRequest("Amul Milk 1L", "560038", "Bangalore", 65.0, 66.0, "Blinkit");
        PriceAlertResponse expected = new PriceAlertResponse();
        expected.setProductQuery("Amul Milk 1L");
        when(priceCompareService.createOrUpdateAlert(request)).thenReturn(expected);

        ResponseEntity<?> response = controller.createPriceAlert(request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(expected, response.getBody());
        verify(priceCompareService).createOrUpdateAlert(request);
    }

    @Test
    void deletePriceAlertReturnsNoContent() {
        ResponseEntity<Void> response = controller.deletePriceAlert(42L);

        assertEquals(HttpStatus.NO_CONTENT, response.getStatusCode());
        verify(priceCompareService).deleteAlert(42L);
    }

    @Test
    void checkPriceAlertsDelegatesToService() {
        PriceAlertResponse alert = new PriceAlertResponse();
        alert.setTriggered(true);
        when(priceCompareService.checkAllAlerts()).thenReturn(List.of(alert));

        List<PriceAlertResponse> result = controller.checkPriceAlerts();

        assertEquals(1, result.size());
        verify(priceCompareService).checkAllAlerts();
    }
}
