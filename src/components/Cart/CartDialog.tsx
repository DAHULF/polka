import { ShoppingBag, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { useCart } from "../../hooks/useCart";
import { useProductsByIds } from "../../hooks/useProductsByIds";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ErrorState } from "../ui/ErrorState";
import { Skeleton } from "../ui/Skeleton";
import { CartItem, CartItemSkeleton } from "./CartItem";

type CartDialogProps = {
    onClose: () => void;
};

/**
 * Компонент диалогового окна корзины товаров с возможностью
 * управления количеством товаров и расчётом итоговой стоимости.
 *
 * @remarks
 * Товары отображаются в порядке добавления в корзину.
 *
 * При ошибке загрузки данных пользователю предлагается повторить попытку.
 * Товары, отсутствующие в каталоге, остаются в корзине,
 * но не учитываются при расчёте итоговой стоимости.
 *
 * Оформление заказа недоступно во время загрузки, при ошибке
 * или наличии недоступных товаров.
 *
 * Оформление заказа реализовано в демонстрационных целях.
 */
export function CartDialog({ onClose }: CartDialogProps) {
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
    const { cart, clear } = useCart();
    const { data, error, isFetching, refresh } = useProductsByIds(cart.map(item => item.productId));

    // Сохраняем порядок добавления в корзину независимо от порядка товаров в каталоге
    const productsById = new Map(data?.map(product => [product.id, product]));
    const items = cart.map(item => ({ ...item, product: productsById.get(item.productId) }));
    const totalPrice = items.reduce((sum, { product, count }) => sum + (product?.price ?? 0) * count, 0);
    const missingProducts = items.some(item => !item.product);
    const loadingProducts = isFetching && missingProducts;

    return (
        <Dialog
            isOpen
            onClose={onClose}
            title="Корзина"
            animation="slide-right"
            className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-lg rounded-none [@media(width>32rem)]:rounded-l-3xl [&>div]:flex-1"
        >
            {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
                    <span className="grid size-20 place-items-center rounded-full bg-primary-soft text-primary">
                        <ShoppingCart aria-hidden="true" className="size-9" />
                    </span>
                    <p role="status" className="text-xl font-bold">Ваша корзина пуста</p>
                    <form method="dialog">
                        <Button type="submit" size="large">Продолжить покупки</Button>
                    </form>
                </div>
            ) : (
                <div className="flex h-full min-h-64 flex-col border-t border-ink/10">
                    <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:-mx-6 sm:px-6">
                        {error && (
                            <ErrorState
                                message={data ? "Не удалось обновить цены" : "Не удалось загрузить товары корзины"}
                                onRetry={refresh}
                            />
                        )}
                        {(!error || data) && (
                            <ul aria-label="Товары в корзине" aria-busy={isFetching} className="divide-y divide-ink/10">
                                {items.map(item => (
                                    isFetching && !item.product
                                        ? <CartItemSkeleton key={item.productId} />
                                        : <CartItem key={item.productId} {...item} />
                                ))}
                            </ul>
                        )}
                    </div>

                    <footer className="flex shrink-0 flex-col gap-2 border-t border-ink/10 pt-4">
                        {!error && !loadingProducts && missingProducts && (
                            <p role="status" className="text-sm text-muted">
                                Чтобы оформить заказ, удалите недоступные товары.
                            </p>
                        )}
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xl font-bold">
                            <span>Итого</span>
                            {loadingProducts ? (
                                <Skeleton className="h-7 w-28" />
                            ) : (
                                <span aria-live="polite" className="text-2xl font-extrabold tracking-tight wrap-anywhere">
                                    {error && !data ? "—" : `${totalPrice.toLocaleString("ru-RU")} ₽`}
                                </span>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Button
                                size="large"
                                className="min-w-0 grow basis-56 px-4"
                                disabled={isFetching || !!error || missingProducts}
                                onClick={() => setIsCheckoutOpen(true)}
                            >
                                <ShoppingBag aria-hidden="true" />
                                Оформить заказ
                            </Button>
                            <Button variant="danger" size="large" className="min-w-0 grow basis-56 px-4" onClick={clear}>
                                <Trash2 aria-hidden="true" />
                                Очистить корзину
                            </Button>
                        </div>
                    </footer>
                </div>
            )}

            {isCheckoutOpen && (
                <Dialog isOpen title="Оформление заказа" onClose={() => setIsCheckoutOpen(false)}>
                    <p>Это демонстрационная версия магазина. Оформление и оплата заказов недоступны.</p>
                    <form method="dialog" className="mt-5">
                        <Button type="submit" className="w-full">Вернуться в корзину</Button>
                    </form>
                </Dialog>
            )}
        </Dialog>
    );
}
