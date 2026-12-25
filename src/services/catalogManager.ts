import { isCatalog } from "../guards";
import type { Catalog, CatalogPage, FilterParams, GetCatalogStatus, Product } from "../types";

/**
 * Текущий статус менеджера каталога.
 */
let currentStatus: GetCatalogStatus = {
    status: "idle",
}

/**
 * Множество callback-ов наблюдателей изменений данных каталога.
 */
const catalogObserverCallbacks = new Set<() => void>();

/**
 * Добавляет переданное функциональное выражение в множество callback-ов наблюдателей изменений данных каталога.
 * 
 * @param callback Добавляемый в множество callback наблюдателя.
 */
export function subscribeOnCatalogChanges(callback: () => void): () => void {
    catalogObserverCallbacks.add(callback);

    return () => {
        catalogObserverCallbacks.delete(callback);
    }
}

/**
 * Оповещает наблюдателей об изменении данных каталога.
 */
function notifySubscribers() {
    catalogObserverCallbacks.forEach(callback => {
        try {
            callback();
        } catch (error) {
            console.error(error);
        }
    });
}

/**
 * Возвращает каталог товаров, отфильтрованный по переданным параметрам.
 * 
 * @param filterParams Параметры фильтрации каталога.
 * @param refresh Флаг обновления данных (true - обновить имеющиеся данные).
 * 
 * @throws {@link Error}  Если запрос завершается с ошибкой, сервер возвращает
 * статус неуспешной обработки запроса, полученный ответ невозможно прочитать в
 * формате JSON, полученные данные не соответствуют типу Catalog или данные некорректны.
 */
export async function getCatalog(
    filterParams: FilterParams,
    refresh = false,
): Promise<CatalogPage> {
    const catalog = await loadCatalog(refresh);
    const filteredCatalog = filterCatalog(catalog, filterParams);
    const catalogPage = getCatalogPage(filteredCatalog, filterParams)

    return {
        ...catalogPage,
        catalog: catalogPage.catalog.map(product => ({ ...product })),
    };
}

/**
 * Возвращает массив категорий товаров.
 * 
 * @param refresh Флаг обновления данных (true - обновить имеющиеся данные).
 * 
 * @throws {@link Error}  Если запрос завершается с ошибкой, сервер возвращает
 * статус неуспешной обработки запроса, полученный ответ невозможно прочитать в
 * формате JSON, полученные данные не соответствуют типу Catalog или данные некорректны.
 */
export async function getCategories(refresh = false): Promise<string[]> {
    const catalog = await loadCatalog(refresh);
    const categories = new Set(catalog.map(product => product.category));

    return Array.from(categories.values());
}

/**
 * Возвращает каталог товаров по заданным ID товаров.
 *
 * @param productIds Массив ID запрашиваемых товаров.
 * @param refresh Флаг обновления данных (true - обновить имеющиеся данные).
 *
 * @throws {@link Error}  Если запрос завершается с ошибкой, сервер возвращает
 * статус неуспешной обработки запроса, полученный ответ невозможно прочитать в
 * формате JSON, полученные данные не соответствуют типу Catalog или данные некорректны.
 */
export async function getProductsByIds(productIds: readonly number[], refresh = false): Promise<Catalog> {
    if (productIds.length === 0) {
        return [];
    }

    const catalog = await loadCatalog(refresh);
    const ids = new Set(productIds);

    return catalog
        .filter(product => ids.has(product.id))
        .map(product => ({ ...product }));
}

/**
 * Возвращает промис запроса или обновления данных, либо каталог из кеша,
 * если такой имеется и функции не был передан флаг обновления данных.
 * 
 * @param refresh Флаг обновления данных (true - обновить имеющиеся данные).
 * 
 * @throws {@link Error}  Если запрос завершается с ошибкой, сервер возвращает
 * статус неуспешной обработки запроса, полученный ответ невозможно прочитать в
 * формате JSON, полученные данные не соответствуют типу Catalog или данные некорректны.
 */
async function loadCatalog(refresh: boolean = false): Promise<Catalog> {
    const cachedCatalog = ("catalog" in currentStatus && currentStatus.catalog !== undefined) ? currentStatus.catalog : undefined;

    // Если запрос не требует обновления данных и у нас есть кешированный каталог, возвращаем каталог из кеша
    if (!refresh && cachedCatalog !== undefined) {
        return cachedCatalog;
    }

    // Если данные в процессе загрузки или запрос требует их обновления, когда они уже 
    // в процессе обновления, возвращаем промис, ожидающий завершения запроса
    if (currentStatus.status === "pending" || (currentStatus.status === "refreshing" && refresh)) {
        return currentStatus.catalogPromise;
    }

    const request = fetchCatalog()
                    .then(catalog => {
                        currentStatus = {
                            status: "success",
                            catalog,
                        };

                        notifySubscribers();

                        return currentStatus.catalog;
                    })
                    .catch((error: unknown) => {
                        const cachedCatalog = (currentStatus.status === "refreshing") ? currentStatus.catalog : undefined;
                        currentStatus = {
                            status: "error",
                            error,
                            catalog: cachedCatalog,
                        };

                        throw error;
                    });

    // Если поток выполнения дошёл до сюда, то либо данных нет, либо запрос требует их обновления
    // Поэтому если данные уже есть, переводим состояние в refreshing
    // Иначе переводим в pending
    if (cachedCatalog !== undefined) {
        currentStatus = {
            status: "refreshing",
            catalogPromise: request,
            catalog: cachedCatalog,
        };
    } else {
        currentStatus = {
            status: "pending",
            catalogPromise: request,
        }
    }

    return request;
}

/**
 * Фильтрует переданный каталог по заданным параметрам фильтрации.
 * 
 * @param catalog Фильтруемый каталог.
 * @param filterParams Параметры фильтрации.
 * 
 * @returns Возвращает отфильтрованную копию исходного каталога.
 * 
 * @remarks
 * Исходный каталог не изменяется.
 */
function filterCatalog(catalog: Catalog, filterParams: FilterParams): Catalog {
    return catalog
        .filter(product => {
            let productFits = true;

            productFits = productFits && (filterParams.search !== null) ? product.title.toLowerCase().includes(filterParams.search.toLowerCase()) : true;
            productFits = productFits && (filterParams.category === null || product.category === filterParams.category);

            return productFits;
        });
}

/**
 * Возвращает страницу пагинации каталога по заданным параметрам фильтрации.
 * 
 * @param catalog Пагинируемый каталог.
 * @param filterParams Параматры фильтрации.
 */
function getCatalogPage(catalog: Catalog, filterParams: FilterParams): CatalogPage {
    const startsWithItem = (filterParams.currentPage - 1) * filterParams.pageSize;

    return {
        catalog: catalog.slice(startsWithItem, startsWithItem + filterParams.pageSize),
        totalProducts: catalog.length,
    }
}

/**
 * Проверяет заданный каталог на корректность.
 * 
 * @param catalog Проверяемый каталог.
 * @returns Возвращает true, если каталог прошёл проверку, и false в противном случае.
 */
function isCatalogValid(catalog: Catalog): boolean {
    const isProductValid = (product: Product) => {
        return (
            Number.isSafeInteger(product.id) &&
            product.id > 0 &&

            product.title.trim().length > 0 &&
            product.title.trim().length <= 100 &&

            Number.isFinite(product.price) &&
            product.price > 0 &&
            product.price <= Number.MAX_SAFE_INTEGER &&

            product.category.trim().length > 0 &&
            product.category.trim().length <= 50 &&

            URL.parse(product.image) &&

            product.description.trim().length > 0 &&
            product.description.trim().length <= 300
        );
    };

    return catalog.every(isProductValid);
}

/**
 * Запрашивает у сервера JSON с данными каталога.
 * 
 * @returns Возвращает промис запроса.
 * @throws {@link Error}  Если запрос завершается с ошибкой, сервер возвращает
 * статус неуспешной обработки запроса, полученный ответ невозможно прочитать в
 * формате JSON, полученные данные не соответствуют типу Catalog или данные некорректны.
 */
async function fetchCatalog(): Promise<Catalog> {
    const response = await fetch(`${import.meta.env.BASE_URL}products.json`, { signal: AbortSignal.timeout(10_000) });

    if (!response.ok) {
        throw new Error("Error: Response received, but response.ok === false");
    }

    const data = await response.json();

    if (!isCatalog(data) || !isCatalogValid(data)) {
        throw new Error("Error: Response parsed, but data is invalid");
    }

    const uniqueDataMap = new Map();
    data.forEach(product => {
        uniqueDataMap.set(product.id, product);
    });

    return Array.from(uniqueDataMap.values());
}