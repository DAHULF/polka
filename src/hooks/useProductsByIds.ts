import { useCallback } from "react";
import { getProductsByIds } from "../services/catalogManager";
import { useCatalogQuery } from "./useCatalogQuery";

/**
 * Загружает товары по заданным идентификаторам.
 *
 * @param productIds Идентификаторы запрашиваемых товаров.
 *
 * @remarks
 * Товары возвращаются в порядке каталога. Повторяющиеся и неизвестные
 * идентификаторы игнорируются. Для пустого списка хук получает пустой
 * массив без загрузки каталога.
 *
 * Новый массив с теми же ID в том же порядке не вызывает повторного запроса.
 */
export function useProductsByIds(productIds: readonly number[]) {
    // Новый массив с теми же ID в том же порядке не должен запускать повторное чтение.
    const idsKey = productIds.join(",");
    const loadProducts = useCallback((refresh: boolean) => {
        const ids = idsKey === "" ? [] : idsKey.split(",").map(Number);
        return getProductsByIds(ids, refresh);
    }, [idsKey]);

    return useCatalogQuery(loadProducts);
}
