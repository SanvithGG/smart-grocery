package com.example.backend.dto;

public class PriceHistoryPointDto {

    private String timestamp;
    private String label;
    private double lowestPrice;
    private double averagePrice;
    private String bestSite;

    public PriceHistoryPointDto() {
    }

    public PriceHistoryPointDto(String timestamp, String label, double lowestPrice, double averagePrice, String bestSite) {
        this.timestamp = timestamp;
        this.label = label;
        this.lowestPrice = lowestPrice;
        this.averagePrice = averagePrice;
        this.bestSite = bestSite;
    }

    public String getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(String timestamp) {
        this.timestamp = timestamp;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public double getLowestPrice() {
        return lowestPrice;
    }

    public void setLowestPrice(double lowestPrice) {
        this.lowestPrice = lowestPrice;
    }

    public double getAveragePrice() {
        return averagePrice;
    }

    public void setAveragePrice(double averagePrice) {
        this.averagePrice = averagePrice;
    }

    public String getBestSite() {
        return bestSite;
    }

    public void setBestSite(String bestSite) {
        this.bestSite = bestSite;
    }
}
