import { useState, type ComponentProps } from "react";
import { CartItemControls } from "./CartItemControls";
import type { Product } from "../../types";
import { twMerge } from "tailwind-merge";
import { ProductDialog } from "./ProductDialog";
import { ProductInfo } from "./ProductInfo";

type ProductCardProps = {
    productData: Product;
} & ComponentProps<"article">;

export function ProductCard({ productData, className, ...props }: ProductCardProps) {
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    return (
        <article className={twMerge("min-w-0", className)} {...props}>
            <ProductInfo
                productData={productData}
                variant="card"
                isSelected={isDialogOpen}
                onProductClick={() => setIsDialogOpen(true)}
                action={<CartItemControls />}
            />

            {isDialogOpen && (
                <ProductDialog
                    productData={productData}
                    onClose={() => setIsDialogOpen(false)}
                    onBuy={() => {
                        // TODO: Подключить добавление товара в корзину.
                    }}
                />
            )}
        </article>
    );
}
