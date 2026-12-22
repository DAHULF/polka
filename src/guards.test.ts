import { describe, test, expect } from "vitest";
import { isProduct, isCatalog, isCartProduct, isCart } from "./guards";
import type { Product, CartProduct } from "./types";

const invalidInputs = [null, undefined, false, 42, "строка", {}, []].map(value => ({ value }));

const product: Product = {
    id: 1,
    title: "Смарт-часы X100",
    price: 7490,
    category: "Гаджеты",
    image: "https://picsum.photos/id/1/600/600",
    description: "Водонепроницаемые, GPS, 7-дневный аккумулятор",
};

function withoutField(sample: Product | CartProduct, field: string) {
    const copy: Record<string, unknown> = { ...sample };
    delete copy[field];
    return copy;
}

describe("isProduct()", () => {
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
    test("принимает пустой каталог", () => {
        expect(isCatalog([])).toBe(true);
    });

    test("принимает массив товаров", () => {
        expect(isCatalog([product, { ...product, id: 2 }])).toBe(true);
    });

    test("не проверяет уникальность id и допустимость цены", () => {
        expect(isCatalog([product, { ...product, price: -1 }])).toBe(true);
    });

    test.each([
        { reason: "null", value: null },
        { reason: "отдельный товар", value: product },
        { reason: "страницу каталога", value: { catalog: [product], totalProducts: 1 } },
        { reason: "вложенный массив", value: [[product]] },
        { reason: "массив с null между товарами", value: [product, null, product] },
        { reason: "массив с неверным типом поля у последнего товара", value: [product, { ...product, price: "7490" }] },
    ])("отклоняет $reason", ({ value }) => {
        expect(isCatalog(value)).toBe(false);
    });
});

const cartProduct: CartProduct = { productId: 1, count: 2 };

describe("isCartProduct()", () => {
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

describe("isCart()", () => {
    test("принимает пустую корзину", () => {
        expect(isCart([])).toBe(true);
    });

    test("принимает массив позиций корзины", () => {
        expect(isCart([cartProduct, { productId: 2, count: 1 }])).toBe(true);
    });

    test("не проверяет уникальность productId и допустимость количества", () => {
        expect(isCart([cartProduct, { ...cartProduct, count: -1 }])).toBe(true);
    });

    test.each([
        { reason: "null", value: null },
        { reason: "строку JSON до разбора", value: JSON.stringify([cartProduct]) },
        { reason: "отдельную позицию", value: cartProduct },
        { reason: "объект с версией и массивом позиций", value: { version: 1, products: [cartProduct] } },
        { reason: "массив товаров каталога", value: [product] },
        { reason: "вложенный массив", value: [[cartProduct]] },
        { reason: "массив с null между позициями", value: [cartProduct, null, cartProduct] },
        { reason: "строковое количество у последней позиции", value: [cartProduct, { productId: 2, count: "1" }] },
    ])("отклоняет $reason", ({ value }) => {
        expect(isCart(value)).toBe(false);
    });
});
