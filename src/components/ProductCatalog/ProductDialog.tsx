import { useId, type ReactNode } from "react";
import type { Product } from "../../types";
import { Dialog } from "../ui/Dialog";
import { ProductInfo } from "../ui/ProductInfo";

type ProductDialogProps = {
    productData: Product | null;
    onClose: () => void;
    action?: ReactNode;
};

/** 
 * Компонент диалогового окна с подробной информацией о выбранном товаре.
 * 
 * @remarks
 * Вызывающий компонент передаёт в productData отображаемый товар.
 *
 * Когда в этот props передаётся null, диалоговое окно закрывается.
 */
export function ProductDialog({ productData, onClose, action }: ProductDialogProps) {
    const descriptionId = useId();

    return (
        <Dialog
            isOpen={productData !== null}
            onClose={onClose}
            title="О товаре"
            animation="fade-up"
            aria-describedby={productData ? descriptionId : undefined}
            className="max-w-4xl"
        >
            {productData && (
                <ProductInfo
                    productData={productData}
                    variant="detailed"
                    descriptionId={descriptionId}
                    action={action}
                />
            )}
        </Dialog>
    );
}
