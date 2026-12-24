import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import type { Product } from "../../types";
import { ImageWithFallback } from "../ui/ImageWithFallback";

/**
 * Варианты стилизации компонента с информацией о товаре.
 */
const productInfoVariants = cva("relative isolate min-w-0 text-ink", {
    variants: {
        variant: {
            card: "flex h-full flex-col gap-2 sm:gap-2.5",
            detailed: "grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-8",
        },
        clickable: {
            true: `
                group/product
                before:pointer-events-none before:absolute before:-z-10
                before:-inset-2 sm:before:-inset-3
                before:rounded-2xl before:bg-muted/20
                before:opacity-0 hover:before:opacity-100
                has-[h3_button:focus-visible]:before:opacity-100
                has-[h3_button:focus-visible]:before:outline-2
                has-[h3_button:focus-visible]:before:outline-ink
                has-[h3_button:active]:before:opacity-100
                has-[h3_button:active]:before:bg-primary-soft
                motion-safe:before:transition-[opacity,background-color]
                motion-safe:before:duration-300 motion-safe:before:ease-out
                motion-safe:has-[h3_button:active]:before:duration-100

                after:pointer-events-none after:absolute after:left-1/2 after:-translate-x-1/2
                after:-bottom-1 sm:after:-bottom-1.5 after:w-2/3 after:h-[0.15em]
                after:rounded-full after:bg-primary after:scale-x-0
                motion-safe:after:transition-transform motion-safe:after:duration-300 motion-safe:after:ease-out

                [&>span]:overflow-clip [&>span]:rounded-xl sm:[&>span]:rounded-2xl
                motion-safe:[&>span>img]:transition-[opacity,scale] motion-safe:[&>span>img]:duration-300
                motion-safe:[&>span]:transition-transform
                motion-safe:[&>span]:duration-300 motion-safe:[&>span]:ease-out
                motion-safe:hover:[&>span]:translate-y-[-0.3rem]
                sm:motion-safe:hover:[&>span]:-translate-y-2
                motion-safe:has-[h3_button:focus-visible:not(:active)]:[&>span]:translate-y-[-0.3rem]
                sm:motion-safe:has-[h3_button:focus-visible:not(:active)]:[&>span]:-translate-y-2
                motion-safe:has-[h3_button:active]:[&>span]:translate-y-0
                motion-safe:has-[h3_button:active]:[&>span]:duration-100
            `,
            false: null,
        },
        selected: {
            true: `
                before:opacity-100 before:bg-primary/40 after:scale-x-100
                hover:before:bg-primary/25
                has-[h3_button:focus-visible]:before:bg-primary/25
                has-[h3_button:active]:before:bg-primary/55
                motion-safe:[&>span]:translate-y-[-0.3em]
                motion-safe:[&>span>img]:scale-110
            `,
            false: null,
        },
    },
});

/**
 * Тип props компонента ProductInfo.
 */
type ProductInfoProps = {
    productData: Product;
    variant: NonNullable<VariantProps<typeof productInfoVariants>["variant"]>;
    isSelected?: boolean;
    onProductClick?: () => void;
    className?: string;

    /** Управляемый идентификатор блока с текстом товара для aria-describedby диалога. */
    descriptionId?: string;

    /** Кнопка покупки или управление количеством товара рядом с ценой. */
    action?: ReactNode;
};

/**
 * Форматтер цены товара.
 */
const priceFormatter = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
});

/** 
 * Компонент, отображающий информацию о товаре и позволяющий добавлять его
 * в корзину и удалять его оттуда через компонент управления товаром в корзине.
 */
export function ProductInfo({
    productData,
    variant,
    isSelected = false,
    onProductClick,
    descriptionId,
    action,
    className,
}: ProductInfoProps) {
    const { title, category, image, description, price } = productData;
    const isCard = variant === "card";
    const titleContent = (
        <span className={twMerge(
            isCard && "line-clamp-3 motion-safe:transition-transform motion-safe:duration-300",
            isSelected && "motion-safe:translate-y-[0.05em]",
        )}>
            {title}
        </span>
    );

    return (
        <div className={twMerge(
            productInfoVariants({ variant, clickable: Boolean(onProductClick), selected: isSelected }),
            className,
        )}>
            <ImageWithFallback
                src={image}
                alt={title}
                className={twMerge(
                    "w-full rounded-xl bg-surface",
                    isCard
                        ? "aspect-4/3 object-cover sm:aspect-11/8 sm:rounded-2xl"
                        : "aspect-square max-h-[42dvh] object-contain md:max-h-[55dvh]",
                )}
            />

            <div className={twMerge(
                "flex min-w-0 flex-col wrap-anywhere",
                isCard ? "grow gap-2 sm:gap-2.5" : "self-stretch gap-5",
            )}>
                <div id={descriptionId}>
                    <p
                        className={twMerge(
                            "font-medium text-ink/70",
                            "group-hover/product:text-ink/50 group-has-[h3_button:focus-visible]/product:text-ink/50",
                            isCard ? "truncate text-xs sm:text-sm xl:text-base" : "text-sm",
                        )}
                        title={isCard ? category : undefined}
                    >
                        {category}
                    </p>
                    <h3
                        className={twMerge(
                            "mt-1 font-bold tracking-tight",
                            isCard
                                ? "text-sm/tight sm:text-base/tight xl:text-lg/tight"
                                : "text-2xl/tight sm:text-3xl/tight",
                        )}
                        title={isCard ? title : undefined}
                    >
                        {onProductClick ? (
                            <button
                                type="button"
                                aria-haspopup="dialog"
                                className="
                                    block w-full cursor-pointer text-left
                                    group-hover/product:text-ink/70 focus-visible:text-ink/70 active:text-ink
                                    motion-safe:transition-colors motion-safe:duration-300 motion-safe:ease-out
                                    after:absolute after:inset-0 after:rounded-xl
                                    focus-visible:outline-none
                                "
                                onClick={onProductClick}
                            >
                                {titleContent}
                            </button>
                        ) : titleContent}
                    </h3>
                    {!isCard && (
                        <p className="mt-4 leading-relaxed whitespace-pre-line">{description}</p>
                    )}
                </div>

                <div className={twMerge(
                    "mt-auto flex",
                    isCard
                        ? "flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
                        : "flex-wrap items-center gap-3",
                )}>
                    <p className={twMerge(
                        "min-w-0 tracking-tight",
                        isCard
                            ? "text-lg font-extrabold sm:text-xl xl:text-2xl"
                            : "grow text-xl font-bold sm:text-2xl",
                    )}>
                        {priceFormatter.format(price)}
                    </p>
                    {action && (
                        <div className={twMerge("relative z-10 grid", !isCard && "grow")}>
                            {action}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
