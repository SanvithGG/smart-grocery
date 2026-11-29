package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class ScannedGroceryItemDto {
    private String name;
    private String brand;
    private String category;
    private String quantityOrSize;
    private String barcode;
    private Double confidence;
}
