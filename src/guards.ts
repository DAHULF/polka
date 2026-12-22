import type { Product, CartProduct, Catalog, Cart } from "./types";

/**
 * Type guard типа Product.
 */
export function isProduct(value: unknown): value is Product {
    return (
        typeof value === "object" &&
        value !== null &&

        "id" in value &&
        typeof value.id === "number" &&

        "title" in value &&
        typeof value.title === "string" &&

        "price" in value &&
        typeof value.price === "number" &&

        "category" in value &&
        typeof value.category === "string" &&

        "image" in value &&
        typeof value.image === "string" &&

        "description" in value &&
        typeof value.description === "string"
    );
}

/**
 * Type guard типа Catalog.
 */
export function isCatalog(value: unknown): value is Catalog {
    return (
        Array.isArray(value) && 
        value.every(isProduct)
    );
}

/**
 * Type guard типа CartProduct.
 */
export function isCartProduct(value: unknown): value is CartProduct {
    return (
        typeof value === "object" &&
        value !== null &&

        "productId" in value &&
        typeof value.productId === "number" &&

        "count" in value &&
        typeof value.count === "number"
    );
}

export function isCart(value: unknown): value is Cart {
    return (
        Array.isArray(value) && 
        value.every(isCartProduct)
    );
}