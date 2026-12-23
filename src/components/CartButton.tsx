import type { ComponentProps } from "react";
import { Button } from "./ui/Button";
import { ShoppingCart } from "lucide-react";
import { twMerge } from "tailwind-merge";

type CartButtonProps = {
    cartSize: number;
} & ComponentProps<"button">;

export function CartButton({ cartSize, className, ...props }: CartButtonProps) {
    return (
        <Button className={twMerge("group px-3 py-2", className)} aria-label={`Корзина товаров: ${cartSize}`} { ...props }>
            <div className="flex items-center gap-2">
                <ShoppingCart />

                <span
                    className="hidden min-[500px]:inline"
                >
                    Корзина
                </span>

                {
                    cartSize > 0 &&
                    <div
                        className="
                            h-8 min-w-8 px-1.5 text-sm tabular-nums
                            text-white bg-ink rounded-full grid place-items-center
                            group-hover:bg-ink/75 group-focus-visible:bg-ink/75 group-active:bg-ink/95
                            motion-safe:transition-colors motion-safe:duration-200
                        "
                    >
                        { cartSize < 100 ? cartSize : "99+" }
                    </div>
                }
            </div>
        </Button>
    );
}