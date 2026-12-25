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
 * Результат изменения корзины.
 *
 * - `success` — изменения сохранены в памяти и в `localStorage`.
 * - `memory-only` — корзина обновлена только в памяти. Запись в `localStorage`
 *   заблокирована или завершилась ошибкой. При перезагрузке страницы изменения могут потеряться.
 * - `invalid-input` — операция отклонена из-за некорректных данных.
 *   Также возвращается при вызове `decrement` или `remove` для товара, которого нет в корзине.
 */
export type CartActionResult =
    | "success"
    | "memory-only"
    | "invalid-input";
