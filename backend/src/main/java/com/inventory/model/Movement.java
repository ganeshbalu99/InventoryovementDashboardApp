package com.inventory.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class Movement {
    private String id;
    private String timestamp;
    private String sku;
    private String movementType;
    private Integer quantity;
    private String warehouse;
}
