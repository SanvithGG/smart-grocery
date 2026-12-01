package com.example.backend.dto;

import java.time.LocalDateTime;

public class PriceAlertResponse {

    private Long id;
    private String productQuery;
    private String pincode;
    private String location;
    private Double targetPrice;
    private Double baselinePrice;
    private Double lowestSeenPrice;
    private Double lastCheckedPrice;
    private String bestSite;
    private Boolean active;
    private Boolean triggered;
    private Boolean isLowestRecordedPrice;
    private String alertReason;
    private LocalDateTime createdAt;
    private LocalDateTime lastCheckedAt;
    private PriceTrendDto priceTrend;

    public PriceAlertResponse() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getProductQuery() {
        return productQuery;
    }

    public void setProductQuery(String productQuery) {
        this.productQuery = productQuery;
    }

    public String getPincode() {
        return pincode;
    }

    public void setPincode(String pincode) {
        this.pincode = pincode;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public Double getTargetPrice() {
        return targetPrice;
    }

    public void setTargetPrice(Double targetPrice) {
        this.targetPrice = targetPrice;
    }

    public Double getBaselinePrice() {
        return baselinePrice;
    }

    public void setBaselinePrice(Double baselinePrice) {
        this.baselinePrice = baselinePrice;
    }

    public Double getLowestSeenPrice() {
        return lowestSeenPrice;
    }

    public void setLowestSeenPrice(Double lowestSeenPrice) {
        this.lowestSeenPrice = lowestSeenPrice;
    }

    public Double getLastCheckedPrice() {
        return lastCheckedPrice;
    }

    public void setLastCheckedPrice(Double lastCheckedPrice) {
        this.lastCheckedPrice = lastCheckedPrice;
    }

    public String getBestSite() {
        return bestSite;
    }

    public void setBestSite(String bestSite) {
        this.bestSite = bestSite;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    public Boolean getTriggered() {
        return triggered;
    }

    public void setTriggered(Boolean triggered) {
        this.triggered = triggered;
    }

    public Boolean getIsLowestRecordedPrice() {
        return isLowestRecordedPrice;
    }

    public void setIsLowestRecordedPrice(Boolean isLowestRecordedPrice) {
        this.isLowestRecordedPrice = isLowestRecordedPrice;
    }

    public String getAlertReason() {
        return alertReason;
    }

    public void setAlertReason(String alertReason) {
        this.alertReason = alertReason;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getLastCheckedAt() {
        return lastCheckedAt;
    }

    public void setLastCheckedAt(LocalDateTime lastCheckedAt) {
        this.lastCheckedAt = lastCheckedAt;
    }

    public PriceTrendDto getPriceTrend() {
        return priceTrend;
    }

    public void setPriceTrend(PriceTrendDto priceTrend) {
        this.priceTrend = priceTrend;
    }
}
