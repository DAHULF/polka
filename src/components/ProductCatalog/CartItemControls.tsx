import { Button } from "../ui/Button";
import { Plus } from "lucide-react";

export function CartItemControls () {
    return (
        <Button
            variant="secondary"
            aria-label="Добавить в корзину"
            className="
                h-11 bg-ink/10 p-0 sm:w-11
                enabled:hover:bg-primary-soft enabled:hover:text-primary
                enabled:active:bg-primary/25 [&_svg]:size-6
            "
        >
            <Plus strokeWidth={2.5} />
        </Button>
    );
}
