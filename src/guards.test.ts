import { describe, test, expect } from "vitest";
import { isProduct, isCartProduct } from "./guards";
import type { Product, CartProduct } from "./types";

const invalidInputs = [null, undefined, false, 42, "строка", {}, []].map(value => ({ value }));

function withoutField(sample: Product | CartProduct, field: string) {
    const copy: Record<string, unknown> = { ...sample };
    delete copy[field];
    return copy;
}

describe("isProduct()", () => {
    const product: Product = {
        id: 1,
        title: "Смарт-часы X100",
        price: 7490,
        category: "Гаджеты",
        image: "https://picsum.photos/id/1/600/600",
        description: "Водонепроницаемые, GPS, 7-дневный аккумулятор",
    };

    test("принимает товар со всеми обязательными полями", () => {
        expect(isProduct(product)).toBe(true);
    });

    test("допускает дополнительные поля", () => {
        expect(isProduct({ ...product, inStock: true })).toBe(true);
    });

    test("не проверяет содержимое строк, формат URL и допустимость цены", () => {
        expect(isProduct({ ...product, title: "", image: "не URL", price: -1 })).toBe(true);
    });

    test.each(invalidInputs)("отклоняет $value", ({ value }) => {
        expect(isProduct(value)).toBe(false);
    });

    test.each(Object.keys(product))("отклоняет товар без поля %s", field => {
        expect(isProduct(withoutField(product, field))).toBe(false);
    });

    test.each([
        { field: "id", value: "1" },
        { field: "title", value: 42 },
        { field: "price", value: "7490" },
        { field: "category", value: ["Гаджеты"] },
        { field: "image", value: null },
        { field: "description", value: false },
    ])("отклоняет неверный тип поля $field", ({ field, value }) => {
        expect(isProduct({ ...product, [field]: value })).toBe(false);
    });
});

describe("isCatalog()", () => {
    test.todo("Проверки isCatalog()");
});

describe("isCartProduct()", () => {
    const cartProduct: CartProduct = { productId: 1, count: 2 };

    test("принимает позицию корзины с числовыми productId и count", () => {
        expect(isCartProduct(cartProduct)).toBe(true);
    });

    test("допускает дополнительные поля", () => {
        expect(isCartProduct({ ...cartProduct, price: 7490 })).toBe(true);
    });

    test("не проверяет допустимость идентификатора и количества", () => {
        expect(isCartProduct({ productId: 0, count: -1.5 })).toBe(true);
    });

    test.each(invalidInputs)("отклоняет $value", ({ value }) => {
        expect(isCartProduct(value)).toBe(false);
    });

    test.each(Object.keys(cartProduct))("отклоняет позицию без поля %s", field => {
        expect(isCartProduct(withoutField(cartProduct, field))).toBe(false);
    });

    test.each([
        { field: "productId", value: "1" },
        { field: "count", value: "2" },
    ])("отклоняет неверный тип поля $field", ({ field, value }) => {
        expect(isCartProduct({ ...cartProduct, [field]: value })).toBe(false);
    });
});
