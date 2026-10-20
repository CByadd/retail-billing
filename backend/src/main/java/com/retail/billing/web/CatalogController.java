package com.retail.billing.web;

import com.retail.billing.domain.Category;
import com.retail.billing.domain.Item;
import com.retail.billing.domain.Repositories.CategoryRepository;
import com.retail.billing.domain.Repositories.ItemRepository;
import com.retail.billing.service.ImageStorage;
import com.retail.billing.web.Dtos.CategoryForm;
import com.retail.billing.web.Dtos.CategoryResponse;
import com.retail.billing.web.Dtos.ItemForm;
import com.retail.billing.web.Dtos.ItemResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** Categories and items. Reads: any signed-in user. Writes: ADMIN (see SecurityConfig). */
@RestController
@RequestMapping("/api")
public class CatalogController {
    private final CategoryRepository categories;
    private final ItemRepository items;
    private final ImageStorage images;

    public CatalogController(CategoryRepository categories, ItemRepository items, ImageStorage images) {
        this.categories = categories;
        this.items = items;
        this.images = images;
    }

    @GetMapping("/categories")
    public List<CategoryResponse> categories() {
        Map<Long, Long> counts = items.countPerCategory().stream()
                .collect(Collectors.toMap(r -> (Long) r[0], r -> (Long) r[1]));
        return categories.findAll(Sort.by("name")).stream()
                .map(c -> CategoryResponse.of(c, counts.getOrDefault(c.getId(), 0L))).toList();
    }

    @PostMapping(value = "/categories", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryResponse createCategory(@Valid @ModelAttribute CategoryForm form,
                                           @RequestParam(required = false) MultipartFile image) {
        checkNameFree(form.name(), null);
        String url = images.store(image);
        Category saved = categories.save(new Category(form.name().strip(), form.description(), form.bgColor(), url));
        return CategoryResponse.of(saved, 0);
    }

    @PutMapping(value = "/categories/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CategoryResponse updateCategory(@PathVariable Long id, @Valid @ModelAttribute CategoryForm form,
                                           @RequestParam(required = false) MultipartFile image) {
        Category c = categories.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        checkNameFree(form.name(), id);
        c.update(form.name().strip(), form.description(), form.bgColor());
        String url = images.store(image);
        String old = c.getImageUrl();
        if (url != null) c.setImageUrl(url);
        Category saved = categories.save(c);
        if (url != null) images.delete(old);
        long count = items.countPerCategory().stream().filter(r -> id.equals(r[0])).mapToLong(r -> (Long) r[1]).sum();
        return CategoryResponse.of(saved, count);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable Long id) {
        Category c = categories.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        if (items.existsByCategoryId(id))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Delete or move this category's items first");
        categories.delete(c);
        images.delete(c.getImageUrl());
    }

    @GetMapping("/items")
    public List<ItemResponse> items() {
        return items.findAll(Sort.by("name")).stream().map(ItemResponse::of).toList();
    }

    @PostMapping(value = "/items", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ItemResponse createItem(@Valid @ModelAttribute ItemForm form,
                                   @RequestParam(required = false) MultipartFile image) {
        Category category = category(form.categoryId());
        checkCodeFree(form.code(), null);
        String url = images.store(image);
        Item item = new Item(form.name().strip(), form.description(), form.price(), form.stock(), category, url);
        item.setCode(form.code());
        return ItemResponse.of(items.save(item));
    }

    @PutMapping(value = "/items/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ItemResponse updateItem(@PathVariable Long id, @Valid @ModelAttribute ItemForm form,
                                   @RequestParam(required = false) MultipartFile image) {
        Item item = item(id);
        checkCodeFree(form.code(), id);
        item.update(form.name().strip(), form.description(), form.price(), form.stock(), category(form.categoryId()));
        item.setCode(form.code());
        String url = images.store(image);
        String old = item.getImageUrl();
        if (url != null) item.setImageUrl(url);
        Item saved = items.save(item);
        if (url != null) images.delete(old);
        return ItemResponse.of(saved);
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteItem(@PathVariable Long id) {
        Item item = item(id);
        items.delete(item);
        images.delete(item.getImageUrl());
    }

    private void checkNameFree(String name, Long exceptId) {
        categories.findByNameIgnoreCase(name.strip()).filter(c -> !c.getId().equals(exceptId)).ifPresent(c -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Category already exists");
        });
    }

    private void checkCodeFree(String code, Long exceptId) {
        if (code == null || code.isBlank()) return;
        items.findByCode(code.strip()).filter(i -> !i.getId().equals(exceptId)).ifPresent(i -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Code " + code.strip() + " is already used by " + i.getName());
        });
    }

    private Category category(Long id) {
        return categories.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category not found"));
    }

    private Item item(Long id) {
        return items.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Item not found"));
    }
}
