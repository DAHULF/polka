import { PackageX, Trash2 } from "lucide-react";
import { useCart } from "../../hooks/useCart";
import type { CartProduct, Product } from "../../types";
import { Button } from "../ui/Button";
import { ProductInfo } from "../ui/ProductInfo";
import { Skeleton } from "../ui/Skeleton";
import { CartItemControls } from "./CartItemControls";

type CartItemProps = CartProduct & {
    product: Product | undefined;
};

const rowStyles = `
    grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-3 py-5
    min-[420px]:grid-cols-[6rem_minmax(0,1fr)] min-[420px]:gap-x-4
`;
const imageStyles = "aspect-square w-full rounded-xl min-[420px]:row-span-2";
const controlsStyles = "col-span-2 flex flex-wrap items-center justify-between gap-2 min-[420px]:col-span-1";

/** Позиция сохраняется в корзине, даже если товар исчез из каталога. */

/**
 * Компонент представления товара в корзине.
 *
 * @remarks
 * Не управляет отображением своим отображением в корзине.
 *
 * Если информация об отображаемом товаре не была передана, отображает
 * соответствующую заглушку о недоступности данного товара.
 */
export function CartItem({ productId, product, count }: CartItemProps) {
    const { remove } = useCart();
    const title = product?.title ?? `Товар №${productId}`;
    const removeButton = (
        <Button
            variant="danger"
            size="icon"
            className="-mt-2 -mr-1 shrink-0"
            aria-label={`Удалить из корзины: ${title}`}
            onClick={() => remove(productId)}
        >
            <Trash2 aria-hidden="true" />
        </Button>
    );

    if (product) {
        return (
            <li className="py-5">
                <ProductInfo
                    productData={product}
                    variant="compact"
                    quantity={count}
                    headerAction={removeButton}
                    action={<CartItemControls productId={productId} />}
                />
            </li>
        );
    }

    return (
        <li className={rowStyles}>
            <div className={`${imageStyles} grid place-items-center bg-surface text-muted`}>
                <PackageX aria-hidden="true" className="size-8" />
            </div>

            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="truncate text-sm text-muted">{title}</p>
                    <h3 className="mt-1 leading-snug font-bold wrap-anywhere">
                        Товар больше недоступен
                    </h3>
                </div>
                {removeButton}
            </div>

            <div className={controlsStyles}>
                <span className="text-sm text-muted">{count} шт. · Не входит в итоговую сумму</span>
            </div>
        </li>
    );
}

/**
 * Компонент скелетона для отображения состояния загрузки товара в корзине.
 */
export function CartItemSkeleton() {
    return (
        <li className={rowStyles} aria-hidden="true">
            <Skeleton className={imageStyles} />
            <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-5 w-4/5" />
            </div>
            <div className={controlsStyles}>
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-11 w-30 rounded-xl" />
            </div>
        </li>
    );
}