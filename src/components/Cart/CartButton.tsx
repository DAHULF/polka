import { useState, type ComponentProps } from "react";
import { Button } from "../ui/Button";
import { ShoppingCart } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { useCart } from "../../hooks/useCart";
import { CartDialog } from "./CartDialog";

/**
 * Компонент кнопки открытия корзины с отображением количества товаров.
 *
 * @remarks
 * Если товаров в корзине нет, количество не отображается.
 * Если товаров больше 99, отображается "99+".
 * Количество товаров прописывается в aria-label.
 */
export function CartButton({ className, onClick, ...props }: ComponentProps<"button">) {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const { getProductsCount } = useCart();
    const cartSize = getProductsCount();
    const hasItems = cartSize > 0;

    const button = (
        <Button
            className={twMerge("group h-12 w-21 gap-0 px-3 py-2 min-[500px]:w-40", className)}
            aria-label={`Корзина товаров: ${cartSize}`}
            aria-haspopup="dialog"
            onClick={event => {
                onClick?.(event);
                if (!event.defaultPrevented) setIsDialogOpen(true);
            }}
            {...props}
        >
            <span className="flex shrink-0 items-center gap-2">
                <ShoppingCart aria-hidden="true" />
                <span className="hidden min-[500px]:inline">Корзина</span>
            </span>

            <span
                aria-hidden="true"
                className={twMerge(
                    "flex shrink-0 justify-end motion-safe:transition-[width] motion-safe:duration-200",
                    hasItems ? "w-10" : "w-0",
                )}
            >
                <span className={twMerge(
                    "grid size-8 shrink-0 place-items-center rounded-full bg-ink text-white tabular-nums",
                    "group-hover:bg-ink/75 group-focus-visible:bg-ink/75 group-active:bg-ink/95",
                    "motion-safe:transition-[scale,opacity,background-color] motion-safe:duration-200",
                    hasItems ? "scale-100 opacity-100" : "scale-0 opacity-0",
                    cartSize > 99 ? "text-xs" : "text-sm",
                )}>
                    {hasItems && (cartSize > 99 ? "99+" : cartSize)}
                </span>
            </span>
        </Button>
    );

    return (
        <>
            {button}
            {isDialogOpen && <CartDialog onClose={() => setIsDialogOpen(false)} />}
        </>
    );
}
