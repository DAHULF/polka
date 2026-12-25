import { getCategories } from "../services/catalogManager";
import { useCatalogQuery } from "./useCatalogQuery";

/**
 * Загружает уникальные названия категорий в порядке их первого появления в каталоге.
 */
export function useCategories() {
    return useCatalogQuery(getCategories);
}
