package com.example.backend.dto;

public class PriceAlertRequest {

    private String productQuery;
    private String pincode;
    private String location;
    private Double targetPrice;
    private Double currentPrice;
    private String bestSite;

    public PriceAlertRequest() {
    }

    public PriceAlertRequest(String productQuery, String pincode, String location, Double targetPrice, Double currentPrice, String bestSite) {
        this.productQuery = productQuery;
        this.pincode = pincode;
        this.location = location;
        this.targetPrice = targetPrice;
        this.currentPrice = currentPrice;
        this.bestSite = bestSite;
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

    public Double getCurrentPrice() {
        return currentPrice;
    }

    public void setCurrentPrice(Double currentPrice) {
        this.currentPrice = currentPrice;
    }

    public String getBestSite() {
        return bestSite;
    }

    public void setBestSite(String bestSite) {
        this.bestSite = bestSite;
    }
}
