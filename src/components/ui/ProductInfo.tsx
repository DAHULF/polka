import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import type { Product } from "../../types";
import { ImageWithFallback } from "./ImageWithFallback";

const productInfoVariants = cva("relative isolate min-w-0 text-ink", {
    variants: {
        variant: {
            card: "flex h-full flex-col gap-2 sm:gap-2.5",
            detailed: "grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-8",
            compact: `
                grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-3
                min-[420px]:grid-cols-[6rem_minmax(0,1fr)] min-[420px]:gap-x-4
            `,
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

type ProductInfoProps = {
    productData: Product;
    variant: NonNullable<VariantProps<typeof productInfoVariants>["variant"]>;
    className?: string;

    /** Визуально выделяет выбранный товар. */
    isSelected?: boolean;

    /** Обработчик нажатия на область представления товара. */
    onProductClick?: () => void;

    /** Управляемый идентификатор блока с текстом товара для aria-describedby диалога. */
    descriptionId?: string;

    /** Элемент управления справа от названия товара. */
    headerAction?: ReactNode;

    /** Количество единиц, для которых рассчитывается стоимость. По умолчанию одна. */
    quantity?: number;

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

const catalogCategoryStyles = `
    font-medium text-ink/70
    group-hover/product:text-ink/50 group-has-[h3_button:focus-visible]/product:text-ink/50
`;

/** Стили внутренних элементов компонента для каждого варианта отображения. */
const stylesByVariant = {
    card: {
        image: "aspect-4/3 object-cover sm:aspect-11/8 sm:rounded-2xl",
        content: "flex min-w-0 flex-col wrap-anywhere grow gap-2 sm:gap-2.5",
        category: twMerge(catalogCategoryStyles, "truncate text-xs sm:text-sm xl:text-base"),
        title: "mt-1 font-bold tracking-tight text-sm/tight sm:text-base/tight xl:text-lg/tight",
        footer: "mt-auto flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between",
        price: "min-w-0 tracking-tight text-lg font-extrabold sm:text-xl xl:text-2xl",
    },
    detailed: {
        image: "aspect-square max-h-[42dvh] object-contain md:max-h-[55dvh]",
        content: "flex min-w-0 flex-col wrap-anywhere self-stretch gap-5",
        category: twMerge(catalogCategoryStyles, "text-sm"),
        title: "mt-1 font-bold tracking-tight text-2xl/tight sm:text-3xl/tight",
        footer: "mt-auto flex flex-wrap items-center gap-3",
        price: "min-w-0 tracking-tight grow text-xl font-bold sm:text-2xl",
    },
    compact: {
        image: "aspect-square object-cover",
        // Название и цена занимают отдельные ячейки родительской сетки.
        content: "contents",
        category: "truncate text-sm text-muted",
        title: "mt-1 leading-snug font-bold wrap-anywhere",
        footer: "col-span-2 flex flex-wrap items-center justify-between gap-2 min-[420px]:col-span-1",
        price: "min-w-0 text-lg font-extrabold tracking-tight wrap-anywhere",
    },
};

/** Показывает товар в карточке, подробном или компактном представлении. */

/**
 * Компонент представления информации о товаре.
 *
 * @remarks
 * Поддерживает три варианта отображения:
 * - card — карточка товара в каталоге;
 * - detailed — подробная информация о товаре с описанием;
 * - compact — компактное представление товара в корзине.
 *
 * Если передан обработчик onProductClick, вся область компонента
 * становится кликабельной, за исключением элементов управления,
 * переданных через action и headerAction.
 *
 * При количестве товара больше единицы отображает общую стоимость
 * позиции, а также количество и цену за единицу товара.
 *
 * Компонент не управляет состоянием корзины и выбором товара.
 * Соответствующие элементы управления и обработчики передаются
 * вызывающим компонентом.
 */
export function ProductInfo({
    productData,
    variant,
    isSelected = false,
    onProductClick,
    descriptionId,
    headerAction,
    quantity = 1,
    action,
    className,
}: ProductInfoProps) {
    const { title, category, image, description, price } = productData;
    const styles = stylesByVariant[variant];
    const isCard = variant === "card";
    const isCompact = variant === "compact";

    const productImage = (
        <ImageWithFallback
            src={image}
            alt={title}
            className={twMerge("w-full rounded-xl bg-surface", styles.image)}
        />
    );

    const titleContent = (
        <span className={twMerge(
            isCard && "line-clamp-3 motion-safe:transition-transform motion-safe:duration-300",
            isSelected && "motion-safe:translate-y-[0.05em]",
        )}>
            {title}
        </span>
    );

    const details = (
        <div id={descriptionId} className={headerAction ? "min-w-0" : undefined}>
            <p className={styles.category} title={isCard ? category : undefined}>
                {category}
            </p>
            <h3 className={styles.title} title={isCard ? title : undefined}>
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
            {variant === "detailed" && (
                <p className="mt-4 leading-relaxed whitespace-pre-line">{description}</p>
            )}
        </div>
    );

    const total = <p className={styles.price}>{priceFormatter.format(price * quantity)}</p>;
    const priceContent = quantity > 1 ? (
        <div className={twMerge("min-w-0 wrap-anywhere", variant === "detailed" && "grow")}>
            {total}
            <p className="text-xs text-muted">
                {quantity} × {priceFormatter.format(price)}
            </p>
        </div>
    ) : total;

    return (
        <div className={twMerge(
            productInfoVariants({ variant, clickable: Boolean(onProductClick), selected: isSelected }),
            className,
        )}>
            {isCompact ? (
                <div className="aspect-square w-full rounded-xl min-[420px]:row-span-2">
                    {productImage}
                </div>
            ) : productImage}

            <div className={styles.content}>
                {headerAction ? (
                    <div className="flex items-start justify-between gap-2">
                        {details}
                        {onProductClick ? <div className="relative z-10">{headerAction}</div> : headerAction}
                    </div>
                ) : details}

                <div className={styles.footer}>
                    {priceContent}
                    {action && (
                        <div className={twMerge("relative z-10 grid", variant === "detailed" && "grow")}>
                            {action}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
