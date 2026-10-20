package com.retail.billing.web;

import com.retail.billing.service.ImageStorage;
import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Public, like any product image. Names are random UUIDs and never change, so cache forever. */
@RestController
public class ImageController {
    private final ImageStorage images;

    public ImageController(ImageStorage images) {
        this.images = images;
    }

    @GetMapping("/uploads/{name:[0-9a-f-]{36}\\.[a-z]{3,4}}")
    public ResponseEntity<byte[]> image(@PathVariable String name) {
        return images.load(name)
                .map(i -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(i.contentType()))
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                        .body(i.data()))
                .orElse(ResponseEntity.notFound().build());
    }
}
