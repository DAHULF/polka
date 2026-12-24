import { getCategories } from "../services/catalogManager";
import { useCatalogQuery } from "./useCatalogQuery";

/** Возвращает категории из общего каталога товаров. */
export function useCategories() {
    return useCatalogQuery(getCategories);
}
