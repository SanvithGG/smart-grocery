package com.example.backend.dto;

import java.util.List;

public class PriceTrendDto {

    private double currentLowestPrice;
    private double historicalLowestPrice;
    private double historicalHighestPrice;
    private double previousLowestPrice;
    private double priceChangeAmount;
    private double priceChangePercent;
    private Boolean isLowestRecordedPrice;
    private String trendDirection;
    private String alertMessage;
    private int snapshotCount;
    private List<PriceHistoryPointDto> history;

    public PriceTrendDto() {
    }

    public PriceTrendDto(
            double currentLowestPrice,
            double historicalLowestPrice,
            double historicalHighestPrice,
            double previousLowestPrice,
            double priceChangeAmount,
            double priceChangePercent,
            Boolean isLowestRecordedPrice,
            String trendDirection,
            String alertMessage,
            int snapshotCount,
            List<PriceHistoryPointDto> history
    ) {
        this.currentLowestPrice = currentLowestPrice;
        this.historicalLowestPrice = historicalLowestPrice;
        this.historicalHighestPrice = historicalHighestPrice;
        this.previousLowestPrice = previousLowestPrice;
        this.priceChangeAmount = priceChangeAmount;
        this.priceChangePercent = priceChangePercent;
        this.isLowestRecordedPrice = isLowestRecordedPrice;
        this.trendDirection = trendDirection;
        this.alertMessage = alertMessage;
        this.snapshotCount = snapshotCount;
        this.history = history;
    }

    public double getCurrentLowestPrice() {
        return currentLowestPrice;
    }

    public void setCurrentLowestPrice(double currentLowestPrice) {
        this.currentLowestPrice = currentLowestPrice;
    }

    public double getHistoricalLowestPrice() {
        return historicalLowestPrice;
    }

    public void setHistoricalLowestPrice(double historicalLowestPrice) {
        this.historicalLowestPrice = historicalLowestPrice;
    }

    public double getHistoricalHighestPrice() {
        return historicalHighestPrice;
    }

    public void setHistoricalHighestPrice(double historicalHighestPrice) {
        this.historicalHighestPrice = historicalHighestPrice;
    }

    public double getPreviousLowestPrice() {
        return previousLowestPrice;
    }

    public void setPreviousLowestPrice(double previousLowestPrice) {
        this.previousLowestPrice = previousLowestPrice;
    }

    public double getPriceChangeAmount() {
        return priceChangeAmount;
    }

    public void setPriceChangeAmount(double priceChangeAmount) {
        this.priceChangeAmount = priceChangeAmount;
    }

    public double getPriceChangePercent() {
        return priceChangePercent;
    }

    public void setPriceChangePercent(double priceChangePercent) {
        this.priceChangePercent = priceChangePercent;
    }

    public Boolean getIsLowestRecordedPrice() {
        return isLowestRecordedPrice;
    }

    public void setIsLowestRecordedPrice(Boolean isLowestRecordedPrice) {
        this.isLowestRecordedPrice = isLowestRecordedPrice;
    }

    public String getTrendDirection() {
        return trendDirection;
    }

    public void setTrendDirection(String trendDirection) {
        this.trendDirection = trendDirection;
    }

    public String getAlertMessage() {
        return alertMessage;
    }

    public void setAlertMessage(String alertMessage) {
        this.alertMessage = alertMessage;
    }

    public int getSnapshotCount() {
        return snapshotCount;
    }

    public void setSnapshotCount(int snapshotCount) {
        this.snapshotCount = snapshotCount;
    }

    public List<PriceHistoryPointDto> getHistory() {
        return history;
    }

    public void setHistory(List<PriceHistoryPointDto> history) {
        this.history = history;
    }
}
