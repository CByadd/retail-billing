package com.retail.billing.service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** Stores uploaded images in the database, served at /uploads/{name}. */
@Service
public class ImageStorage {
    private static final Map<String, String> EXTENSIONS =
            Map.of("image/png", ".png", "image/jpeg", ".jpg", "image/webp", ".webp", "image/gif", ".gif");

    public record Image(String contentType, byte[] data) {}

    private final JdbcTemplate jdbc;

    public ImageStorage(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Returns the public URL, or null when no file was sent. */
    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) return null;
        String type = file.getContentType();
        String ext = EXTENSIONS.get(type);
        if (ext == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image must be PNG, JPEG, WEBP or GIF");
        // Name is ours, never the client's; the stored type is from the whitelist above.
        String name = UUID.randomUUID() + ext;
        try {
            jdbc.update("insert into images (name, content_type, data, created_at) values (?, ?, ?, ?)",
                    name, type, file.getBytes(), OffsetDateTime.now());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return "/uploads/" + name;
    }

    public Optional<Image> load(String name) {
        return jdbc.query("select content_type, data from images where name = ?",
                (rs, i) -> new Image(rs.getString(1), rs.getBytes(2)), name).stream().findFirst();
    }

    public void delete(String url) {
        if (url != null && url.startsWith("/uploads/"))
            jdbc.update("delete from images where name = ?", url.substring("/uploads/".length()));
    }
}
