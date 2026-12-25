import { useState, type ComponentProps, type ReactNode } from "react";
import type { Product } from "../../types";
import { twMerge } from "tailwind-merge";
import { ProductDialog } from "./ProductDialog";
import { ProductInfo } from "../ui/ProductInfo";

type ProductCardProps = {
    productData: Product;
    action?: ReactNode;
} & ComponentProps<"article">;

/**
 * Компонент карточки товара для его отображения в сетке.
 */
export function ProductCard({ productData, action, className, ...props }: ProductCardProps) {
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    return (
        <article className={twMerge("min-w-0", className)} {...props}>
            <ProductInfo
                productData={productData}
                variant="card"
                isSelected={isDialogOpen}
                onProductClick={() => setIsDialogOpen(true)}
                action={action}
            />

            {isDialogOpen && (
                <ProductDialog
                    productData={productData}
                    onClose={() => setIsDialogOpen(false)}
                    action={action}
                />
            )}
        </article>
    );
}
