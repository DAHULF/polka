import { Minus, Plus, ShoppingCart } from "lucide-react";
import { useRef } from "react";
import { twMerge } from "tailwind-merge";
import { useCart } from "../../hooks/useCart";
import { Button } from "../ui/Button";

type CartItemControlsProps = {
    productId: number;
    className?: string;
};

const quantityButtonStyles = `
    size-11 shrink-0 text-primary
    enabled:hover:bg-transparent enabled:active:bg-transparent
    enabled:hover:[&_svg]:brightness-80 enabled:focus-visible:[&_svg]:brightness-80
    enabled:active:[&_svg]:brightness-60
    motion-safe:[&_svg]:transition-[filter,scale] motion-safe:[&_svg]:duration-150
    motion-safe:enabled:hover:[&_svg]:scale-110 motion-safe:enabled:active:[&_svg]:scale-100
    [&_svg]:stroke-3
`;

/**
 * Компонент управления количеством товара в корзине по переданному ID.
 *
 * @remarks
 * Не проверяет существование товара с заданным ID в каталоге.
 *
 * Если товара в корзине нет, отображает кнопку "Купить".
 * Иначе отображает кнопки-переключатели для добавления/удаления оной позиции товара.
 *
 * При удалении последней позиции товара полностью удаляет его из корзины,
 * возвращает кнопку "Купить" и устанавливает фокус на неё.
 *
 * При нажатии на кнопку "Купить" после отображения переключателей
 * переводит фокус на кнопку для добавления позиции товара.
 */
export function CartItemControls({ productId, className }: CartItemControlsProps) {
    const { getProductsCount, increment, decrement } = useCart();
    const count = getProductsCount(productId);
    const inCart = count > 0;
    const addButtonRef = useRef<HTMLButtonElement>(null);

    function handleDecrement() {
        // При удалении последней единицы кнопка «−» исчезнет. Сохраняем фокус на «Купить».
        if (count === 1) {
            addButtonRef.current?.focus({ preventScroll: true });
        }
        decrement(productId);
    }

    return (
        <div className={twMerge(
            "flex min-w-30 items-center rounded-xl",
            inCart && "mx-auto w-full max-w-40 bg-primary-soft",
            className,
        )}>
            {inCart && (
                <>
                    <Button
                        variant="ghost"
                        size="icon"
                        className={quantityButtonStyles}
                        aria-label="Уменьшить количество"
                        onClick={handleDecrement}
                    >
                        <Minus aria-hidden="true" />
                    </Button>

                    <output
                        aria-label="Количество товара в корзине"
                        className="grow text-center text-lg font-bold text-ink tabular-nums"
                    >
                        {count}
                    </output>
                </>
            )}

            <Button
                ref={addButtonRef}
                variant={inCart ? "ghost" : "primary"}
                size={inCart ? "icon" : "medium"}
                className={inCart ? quantityButtonStyles : "h-11 grow px-3"}
                aria-label={inCart ? "Увеличить количество" : undefined}
                onClick={() => increment(productId)}
            >
                {inCart ? <Plus aria-hidden="true" /> : (
                    <>
                        <ShoppingCart aria-hidden="true" />
                        Купить
                    </>
                )}
            </Button>
        </div>
    );
}
