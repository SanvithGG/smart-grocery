package com.example.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "price_alerts", indexes = {
    @Index(name = "idx_alert_product_pincode", columnList = "productQuery,pincode")
})
public class PriceAlert {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String productQuery;

    @Column(length = 20)
    private String pincode;

    @Column(length = 100)
    private String location;

    private Double targetPrice;

    private Double baselinePrice;

    private Double lowestSeenPrice;

    private Double lastCheckedPrice;

    private String bestSite;

    private Boolean active = true;

    private Boolean triggered = false;

    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime lastCheckedAt = LocalDateTime.now();

    public PriceAlert() {
    }

    public PriceAlert(
            String productQuery,
            String pincode,
            String location,
            Double targetPrice,
            Double baselinePrice,
            Double lowestSeenPrice,
            Double lastCheckedPrice,
            String bestSite
    ) {
        this.productQuery = productQuery;
        this.pincode = pincode;
        this.location = location;
        this.targetPrice = targetPrice;
        this.baselinePrice = baselinePrice;
        this.lowestSeenPrice = lowestSeenPrice;
        this.lastCheckedPrice = lastCheckedPrice;
        this.bestSite = bestSite;
        this.active = true;
        this.triggered = false;
        this.createdAt = LocalDateTime.now();
        this.lastCheckedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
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
}
