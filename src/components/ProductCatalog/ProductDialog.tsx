import { useId } from "react";
import { ShoppingCart } from "lucide-react";
import type { Product } from "../../types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ProductInfo } from "./ProductInfo";

/**
 * Тип props компонента ProductDialog.
 */
type ProductDialogProps = {
    productData: Product | null;
    onClose: () => void;
    onBuy: (productId: number) => void;
};

/** 
 * Компонент диалогового окна с подробной информацией о выбранном товаре.
 * 
 * @remarks Вызывающий компонент передаёт в productData отображаемый товар.
 * Когда в этот props передаётся null, диалоговое окно закрывается.
 */
export function ProductDialog({ productData, onClose, onBuy }: ProductDialogProps) {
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
                    action={
                        <Button size="large" onClick={() => onBuy(productData.id)}>
                            <ShoppingCart aria-hidden="true" />
                            Купить
                        </Button>
                    }
                />
            )}
        </Dialog>
    );
}
