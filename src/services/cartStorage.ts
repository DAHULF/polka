import { isCart } from "../guards";
import type { Cart, CartProduct, CartActionResult } from "../types";

/**
 * Тип сохранённых в LocalStorage данных.
 */
type StoredCart = {
    version: number;
    products: Cart;
};

/**
 * Type guard типа StoredCart.
 */
function isStoredCart(value: unknown): value is StoredCart {
    return (
        typeof value === "object" &&
        value !== null &&

        "version" in value &&
        typeof value.version === "number" &&

        "products" in value &&
        isCart(value.products)
    );
}

const STORAGE_KEY = "polka:cart";                           /** Ключ сохранённых данных. */
const STORAGE_VERSION = 1;                                  /** Версия сохранённых данных. */

/**
 * Флаг блокировки записи в хранилище.
 * 
 * @remarks В случае возникновении ошибки при инициализации кеша первичным
 * чтением данных хранилища, переключается в true, что приводит к полной блокировке
 * записи в хранилище с целью защиты уже записанных туда данных от перезаписи.
 * Данные начинают храниться только в кеше.
 */
let isStorageWriteBlocked = false;

let cachedCart: Map<number, CartProduct> = initCart();      /** Кеш данных из хранилища. */

const storageObserverCallbacks = new Set<() => void>();     /** Множество callback-ов наблюдателей изменений хранилища. */

/**
 * Возвращает данные корзины из кеша.
 */
export async function getCart(): Promise<Cart> {
    return Array.from(cachedCart.values()).map(product => ({...product}));
}

/**
 * Возвращает данные конкретного товара из кеша по ID.
 * 
 * @param productId ID запрашиваемого товара.
 */
export async function getCartProduct(productId: number): Promise<CartProduct | undefined> {
    const product = cachedCart.get(productId);
    return (product !== undefined) ? { ...product } : undefined;
}

/**
 * Добавляет или изменяет данные конкретного товара.
 * 
 * @param product Добавляемые/обновлённые данные товара.
 * @returns Возвращает результат выполнения действия в виде значения типа CartActionResult.
 */
export async function setCartProduct(product: CartProduct): Promise<CartActionResult> {
    if (!isCartProductValid(product)) {
        return "invalid-input";
    }

    cachedCart.set(product.productId, { ...product });

    return commitCartChanges();
}

/**
 * Удаляет данные конкретного товара.
 * 
 * @param productId ID удаляемого товара.
 * @returns Возвращает результат выполнения действия в виде значения типа CartActionResult.
 */
export async function removeCartProduct(productId: number): Promise<CartActionResult> {
    if (!cachedCart.delete(productId)) {
        return "invalid-input";
    }
    
    return commitCartChanges();
}

/**
 * Очищает данные корзины.
 * 
 * @returns Возвращает результат выполнения действия в виде значения типа CartActionResult.
 */
export async function clearCart(): Promise<CartActionResult> {
    cachedCart.clear();

    return commitCartChanges();
}

/**
 * Добавляет переданное функциональное выражение в множество callback-ов наблюдателей изменений данных корзины.
 * 
 * @param callback Добавляемый в множество callback наблюдателя.
 */
export function subscribeOnCartChanges(callback: () => void): () => void {
    storageObserverCallbacks.add(callback);

    return () => {
        storageObserverCallbacks.delete(callback);
    }
}

/**
 * Обработчик события изменения хранилища для синхронизации
 * с данными этой же страницы в других вкладках.
 */
function handleStorageChange(event: StorageEvent) {
    if (event.storageArea !== localStorage) return;
    if (event.key !== STORAGE_KEY && event.key !== null) return;

    try {
        cachedCart = new Map(loadCart().map(product => [product.productId, product]));
        notifySubscribers();
    } catch(error) {
        console.error(`Error while local cart data updating: ${error}`);
    }
}

/**
 * Возвращает инициализирующее значение кеша данных корзины.
 */
function initCart(): Map<number, CartProduct> {
    try {
        const initialCart =  new Map(
            loadCart().map(product => [product.productId, product])
        );

        window.addEventListener("storage", handleStorageChange);

        return initialCart;
    } catch (error) {
        isStorageWriteBlocked = true;
        console.error(`Error: Init cart error: ${error}`);
        return new Map();
    }
}

/**
 * Записывает в хранилище текущие данные из кеша.
 * 
 * @returns Возвращает результат выполнения действия в виде значения типа CartActionResult.
 */
function commitCartChanges(): CartActionResult {
    let result: CartActionResult = "memory-only";

    if (!isStorageWriteBlocked) {
        try {
            saveCart(Array.from(cachedCart.values()));
            result = "success";
        } catch (error) {
            console.error(`Error: Commit cart changes error: ${error}`);
        }
    }

    notifySubscribers();

    return result;
}

/**
 * Оповещает наблюдателей об изменении данных хранилища.
 */
function notifySubscribers() {
    storageObserverCallbacks.forEach(callback => {
        try {
            callback();
        } catch (error) {
            console.error(error);
        }
    });
}

/**
 * Проверяет корректность данных о товаре.
 */
function isCartProductValid(cartProduct: CartProduct) {
    return (
        Number.isSafeInteger(cartProduct.productId) &&
        cartProduct.productId > 0 &&

        Number.isSafeInteger(cartProduct.count) &&
        cartProduct.count > 0
    );
}

/**
 * Проверяет корректность данных, загруженных из хранилища.
 */
function isStoredCartValid(storedCart: StoredCart): boolean {
    return storedCart.version > 0 && storedCart.products.every(isCartProductValid);
}

/**
 * Загружает данные из хранилища.
 * 
 * @throws {@link Error} Если браузер не предоставл доступ к локальному хранилищу
 * или загруженные данные некорректны.
 */
function loadCart(): Cart {
    const storedRecord = localStorage.getItem(STORAGE_KEY);
    if (storedRecord === null) {
        return [];
    }

    const storedCart: unknown = JSON.parse(storedRecord);

    if (!isStoredCart(storedCart) || !isStoredCartValid(storedCart)) {
        throw new Error("Error: Stored cart isn't valid.");
    }

    if (storedCart.version !== STORAGE_VERSION) {
        throw new Error("Unsupported cart storage version");
    }

    return storedCart.products;
}

/**
 * Записывает переданные данные в хранилище.
 * 
 * @param cart Записываемые данные.
 */
function saveCart(cart: Cart) {
    const savingCart: StoredCart = {
        version: STORAGE_VERSION,
        products: cart,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(savingCart));
}