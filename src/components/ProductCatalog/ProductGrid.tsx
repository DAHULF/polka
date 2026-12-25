import type { ComponentProps, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { ProductCardSkeleton } from "./ProductCardSkeleton";
import type { Catalog } from "../../types";
import { ProductCard } from "./ProductCard";

type ProductGridProps = {
    catalogData?: Catalog;
    skeletonsCount?: number;
    renderProductAction?: (productId: number) => ReactNode;
} & ComponentProps<"div">;

/**
 * Компонент сетки каталога товаров.
 */
export function ProductGrid({ catalogData = [], skeletonsCount = 0, renderProductAction, className, ...props }: ProductGridProps) {
    return (
        <div
            className={
                twMerge(`
                    grid grid-cols-2 max-[400px]:grid-cols-1
                    gap-x-3 gap-y-6
                    sm:grid-cols-3 sm:gap-x-5 sm:gap-y-8
                    lg:grid-cols-4
                `, className)
            }
            { ...props }
        >
            {
                catalogData.map(product => (
                    <ProductCard
                        key={product.id}
                        productData={product}
                        action={renderProductAction?.(product.id)}
                    />
                ))
            }

            {
                Array.from({ length: skeletonsCount }, (_, index) => (
                    <ProductCardSkeleton key={index} />
                ))
            }
        </div>
    );
}
