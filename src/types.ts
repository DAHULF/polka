/**
 * Тип товара из каталога.
 */
export type Product = {
    readonly id: number;
    readonly title: string;
    readonly price: number;
    readonly category: string;
    readonly image: string;
    readonly description: string;
};

/**
 * Тип каталога товаров.
 */
export type Catalog = Product[];

/**
 * Тип страницы пагинации каталога.
 */
export type CatalogPage = {
    catalog: Catalog;
    totalProducts: number;
};

/**
 * Тип параметров фильтрации.
 */
export type FilterParams = {
    search: string | null;
    category: string | null;
    currentPage: number;
    pageSize: number;
};

export type GetCatalogStatus = 
    | {
        status: "idle";
    }
    | {
        status: "pending";
        catalogPromise: Promise<Catalog>;
    }
    | {
        status: "error";
        error: unknown;
        catalog?: Catalog;
    }
    | {
        status: "success";
        catalog: Catalog;
    }
    | {
        status: "refreshing";
        catalogPromise: Promise<Catalog>;
        catalog: Catalog;
    }

/**
 * Тип товара из корзины.
 */
export type CartProduct = {
    readonly productId: number;
    count: number;
};

/**
 * Тип содержимого корзины с товарами.
 */
export type Cart = CartProduct[];

/**
 * Тип результата внесения изменений в данные менеджера корзины.
 */
export type CartActionResult =
    | "success"
    | "memory-only"
    | "invalid-input";