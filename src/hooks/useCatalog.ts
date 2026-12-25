import { useCallback } from "react";
import { getCatalog } from "../services/catalogManager";
import type { FilterParams } from "../types";
import { useCatalogQuery } from "./useCatalogQuery";

/**
 * Загружает страницу каталога с учётом фильтрации и пагинации.
 *
 * @param filterParams Параметры фильтрации и пагинации.
 *
 * @remarks
 * При изменении параметров хук автоматически запрашивает новую страницу.
 * После загрузки `data` содержит объект `CatalogPage` со списком товаров
 * текущей страницы (`catalog`) и количеством всех товаров, подходящих
 * под фильтры, до разбиения на страницы (`totalProducts`).
 */
export function useCatalog({ search, category, currentPage, pageSize }: FilterParams) {
    const loadPage = useCallback(
        (refresh: boolean) => getCatalog({ search, category, currentPage, pageSize }, refresh),
        [search, category, currentPage, pageSize],
    );

    return useCatalogQuery(loadPage);
}
