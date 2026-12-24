import { type ComponentProps, useEffect, useState } from "react";
import type { FilterParams } from "../../types";
import { ErrorState } from "../ui/ErrorState";
import { useCatalog } from "../../hooks/useCatalog";
import { ChevronDown, SearchX } from "lucide-react";
import { ProductGrid } from "./ProductGrid/ProductGrid";
import { Pagination } from "./Pagination";

type ProductCatalogProps = {
    filterInputParams: Omit<FilterParams, "pageSize">;
    onPageChange: (currentPage: number) => void;
} & ComponentProps<"section">;

const PAGE_SIZE_OPTIONS = [4, 8, 12, 16, 20];

export function ProductCatalog({ filterInputParams, onPageChange, ...props }: ProductCatalogProps) {
    const [ pageSize, setPageSize ] = useState(PAGE_SIZE_OPTIONS[2]!);

    const { data, error, isPending, refresh } = useCatalog({
        ...filterInputParams,
        pageSize,
    });

    useEffect(() => {
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        window.scrollTo({
            top: 0,
            behavior: reducedMotion ? "instant" : "smooth",
        });
    }, [filterInputParams.currentPage]);

    return (
        <section { ...props }>
            <header
                className="
                    mb-5 flex flex-wrap items-center justify-between
                    gap-x-4 gap-y-3 sm:mb-8
                "
            >
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2
                        className="
                            text-2xl font-extrabold tracking-tight text-ink
                            sm:text-3xl lg:text-4xl
                        "
                    >
                        Каталог товаров
                    </h2>

                    <span
                        className="text-sm text-muted sm:text-base"
                    >
                        {
                            data !== undefined
                                ? `Найдено товаров: ${data.totalProducts}`
                                : ""
                        }
                    </span>
                </div>

                <label className="flex items-center gap-3 text-sm font-medium text-ink sm:text-base">
                    <span>Показывать по:</span>

                    <span className="relative">
                        <select
                            className="
                                h-10 w-20 cursor-pointer appearance-none
                                rounded-xl border border-ink/20 bg-white
                                pl-4 pr-8 font-semibold
                                hover:border-ink/40
                                focus-visible:outline-2
                                focus-visible:outline-offset-2
                                focus-visible:outline-ink
                            "
                            value={pageSize}
                            onChange={
                                event => {
                                    setPageSize(Number(event.currentTarget.value));
                                    onPageChange(1);
                                }
                            }
                        >
                            {PAGE_SIZE_OPTIONS.map(size => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>

                        <ChevronDown
                            aria-hidden="true"
                            className="
                                pointer-events-none absolute right-3 top-1/2
                                size-4 -translate-y-1/2
                            "
                        />
                    </span>
                </label>
            </header>

            {
                (() => {
                    if (error !== null) {
                        return (
                            <ErrorState
                                message="Не удалось загрузить товары"
                                onRetry={refresh}
                            />
                        );
                    }

                    if (isPending) {
                        return (
                            <ProductGrid skeletonsCount={pageSize} />
                        );
                    }

                    if (data === undefined || data.totalProducts === 0) {
                        return (
                            <div
                                role="status"
                                className="flex flex-col items-center rounded-2xl bg-surface px-4 py-10 text-center sm:py-14"
                            >
                                <span className="mb-4 grid size-14 place-items-center rounded-full bg-primary-soft">
                                    <SearchX aria-hidden="true" className="size-7 text-primary" />
                                </span>
                                <p className="text-lg font-bold tracking-tight text-ink sm:text-xl">
                                    Ничего не найдено
                                </p>
                                <p className="mt-1 text-sm text-ink/70 sm:text-base">
                                    Попробуйте изменить запрос или выбрать другую категорию.
                                </p>
                            </div>
                        );
                    }

                    return (
                        <ProductGrid catalogData={data.catalog} />
                    );
                })()
            }

            <Pagination
                className="mt-6"
                totalPages={Math.ceil((data?.totalProducts ?? 0) / pageSize)}
                currentPage={filterInputParams.currentPage}
                onPageChange={onPageChange}
            />

        </section>
    );
}
