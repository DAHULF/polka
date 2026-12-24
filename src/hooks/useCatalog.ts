import { useCallback } from "react";
import { getCatalog } from "../services/catalogManager";
import type { FilterParams } from "../types";
import { useCatalogQuery } from "./useCatalogQuery";

/** Возвращает страницу каталога для текущих фильтров и параметров пагинации. */
export function useCatalog({ search, category, currentPage, pageSize }: FilterParams) {
    const loadPage = useCallback(
        (refresh: boolean) => getCatalog({ search, category, currentPage, pageSize }, refresh),
        [search, category, currentPage, pageSize],
    );

    return useCatalogQuery(loadPage);
}
