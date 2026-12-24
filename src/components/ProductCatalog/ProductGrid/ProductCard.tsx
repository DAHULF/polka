import type { ComponentProps } from "react";
import { CartItemControls } from "./CartItemControls";
import type { Product } from "../../../types";
import { twMerge } from "tailwind-merge";
import { ImageWithFallback } from "../../ui/ImageWithFallback";

type ProductCardProps = {
    productData: Product;
} & ComponentProps<"article">;

const priceFormatter = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
});

export function ProductCard({ productData, className, ...props }: ProductCardProps) {
    const { title, price, category, image } = productData;

    return (
        <article
            className={twMerge("flex min-w-0 flex-col gap-2 text-ink sm:gap-2.5", className)}
            { ...props }
        >
            <ImageWithFallback
                src={image}
                alt={title}
                className="
                    aspect-4/3 w-full rounded-xl bg-surface object-cover
                    sm:aspect-11/8 sm:rounded-2xl
                "
            />

            <div className="flex flex-col gap-1">
                <span className="truncate text-xs font-medium text-ink/70 sm:text-sm xl:text-base" title={category}>
                    {category}
                </span>
                <h3
                    className="
                        line-clamp-3 wrap-anywhere
                        text-sm leading-tight font-bold tracking-tight
                        sm:text-base sm:leading-tight xl:text-lg xl:leading-tight
                    "
                    title={title}
                >
                    {title}
                </h3>
            </div>

            <div className="
                mt-auto flex flex-col gap-2
                sm:flex-row sm:flex-wrap sm:items-center sm:justify-between

                [&>button]:h-11 [&>button]:bg-ink/10 [&>button]:p-0
                sm:[&>button]:w-11
                [&>button:enabled:hover]:bg-primary-soft [&>button:enabled:hover]:text-primary
                [&>button:enabled:active]:bg-primary/25
                [&>button>svg]:size-6 [&>button>svg]:stroke-[2.5]
            ">
                <span className="text-lg font-extrabold tracking-tight sm:text-xl xl:text-2xl">
                    {priceFormatter.format(price)}
                </span>
                <CartItemControls />
            </div>
        </article>
    );
}
