package com.inventory.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.inventory.model.Movement;
import com.inventory.service.MovementService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class MovementController {

    private final MovementService movementService;
    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();

    @Autowired
    public MovementController(MovementService movementService) {
        this.movementService = movementService;
    }

    @GetMapping("/movements")
    public ResponseEntity<List<Movement>> getMovements(
            @RequestParam Optional<String> from,
            @RequestParam Optional<String> to,
            @RequestParam Optional<String> type,
            @RequestParam Optional<String> warehouse
    ) throws IOException {
        List<Movement> movements = movementService.loadMovements();
        return ResponseEntity.ok(movements.stream()
                .filter(m -> matchesDateRange(m.getTimestamp(), from, to))
                .filter(m -> matchesType(m.getMovementType(), type))
                .filter(m -> matchesWarehouse(m.getWarehouse(), warehouse))
                .collect(Collectors.toList()));
    }

    @PostMapping("/verify-file")
    public ResponseEntity<?> verifyFile(
            @RequestParam("file") MultipartFile file,
            @RequestParam("sha") String sha
    ) throws IOException {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body("Uploaded file is empty.");
        }

        String calculatedSha = movementService.computeSha256(file.getBytes());
        if (!calculatedSha.equalsIgnoreCase(sha.trim())) {
            return ResponseEntity.badRequest().body("SHA-256 digest does not match the uploaded JSON file.");
        }

        List<Movement> parsed = mapper.readValue(file.getInputStream(), new TypeReference<List<Movement>>() {
        });
        movementService.saveMovements(parsed);
        return ResponseEntity.ok(parsed);
    }

    private boolean matchesDateRange(String timestamp, Optional<String> from, Optional<String> to) {
        if (from.isEmpty() && to.isEmpty()) {
            return true;
        }
        try {
            OffsetDateTime eventDate = OffsetDateTime.parse(timestamp);
            if (from.isPresent()) {
                OffsetDateTime start = OffsetDateTime.parse(from.get() + "T00:00:00Z");
                if (eventDate.isBefore(start)) {
                    return false;
                }
            }
            if (to.isPresent()) {
                OffsetDateTime end = OffsetDateTime.parse(to.get() + "T23:59:59Z");
                if (eventDate.isAfter(end)) {
                    return false;
                }
            }
            return true;
        } catch (DateTimeParseException e) {
            return false;
        }
    }

    private boolean matchesType(String movementType, Optional<String> type) {
        if (type.isEmpty()) {
            return true;
        }
        String requested = type.get().trim().toUpperCase();
        if (requested.isEmpty() || requested.equals("ALL")) {
            return true;
        }
        return movementType != null && movementType.equalsIgnoreCase(requested);
    }

    private boolean matchesWarehouse(String warehouseValue, Optional<String> warehouse) {
        if (warehouse.isEmpty()) {
            return true;
        }
        String requested = warehouse.get().trim();
        if (requested.isEmpty() || requested.equalsIgnoreCase("ALL")) {
            return true;
        }
        return warehouseValue != null && warehouseValue.equalsIgnoreCase(requested);
    }
}
