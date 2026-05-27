package com.inventory.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.inventory.model.Movement;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;

@Service
public class MovementService {

    private static final Path DATA_FILE = Path.of("data", "movements.json");
    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();

    public MovementService() throws IOException {
        ensureDataFileExists();
    }

    public List<Movement> loadMovements() throws IOException {
        ensureDataFileExists();
        return mapper.readValue(DATA_FILE.toFile(), new TypeReference<List<Movement>>() {
        });
    }

    public List<Movement> saveMovements(List<Movement> movements) throws IOException {
        Files.createDirectories(DATA_FILE.getParent());
        mapper.writerWithDefaultPrettyPrinter().writeValue(DATA_FILE.toFile(), movements);
        return movements;
    }

    public String computeSha256(byte[] data) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(data);
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }

    private void ensureDataFileExists() throws IOException {
        if (Files.notExists(DATA_FILE)) {
            Files.createDirectories(DATA_FILE.getParent());
            mapper.writerWithDefaultPrettyPrinter().writeValue(DATA_FILE.toFile(), defaultMovements());
        }
    }

    private List<Movement> defaultMovements() {
        return List.of(
                new Movement("mv1001", "2026-03-10T17:46:00Z", "SKU003", "IN", 48, "WH1"),
                new Movement("mv1002", "2026-03-11T09:30:00Z", "SKU001", "OUT", 12, "WH2"),
                new Movement("mv1003", "2026-03-11T11:15:00Z", "SKU002", "IN", 30, "WH1"),
                new Movement("mv1004", "2026-03-12T14:20:00Z", "SKU001", "OUT", 8, "WH3"),
                new Movement("mv1005", "2026-03-13T08:45:00Z", "SKU004", "IN", 70, "WH2"),
                new Movement("mv1006", "2026-03-14T16:00:00Z", "SKU003", "OUT", 20, "WH1"),
                new Movement("mv1007", "2026-03-15T10:10:00Z", "SKU005", "IN", 55, "WH2"),
                new Movement("mv1008", "2026-03-16T13:50:00Z", "SKU002", "OUT", 14, "WH3")
        );
    }

    public boolean parseDateRange(String timestamp, String from, String to) {
        try {
            OffsetDateTime eventDateTime = OffsetDateTime.parse(timestamp);
            OffsetDateTime start = from != null ? OffsetDateTime.parse(from + "T00:00:00Z") : null;
            OffsetDateTime end = to != null ? OffsetDateTime.parse(to + "T23:59:59Z") : null;
            if (start != null && eventDateTime.isBefore(start)) {
                return false;
            }
            return end == null || !eventDateTime.isAfter(end);
        } catch (DateTimeParseException e) {
            return false;
        }
    }
}
