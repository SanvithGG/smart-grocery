package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class PhotoScanResponse {
    private List<ScannedGroceryItemDto> items;
    private String suggestedQuery;
    private String source;
    private String note;
}
