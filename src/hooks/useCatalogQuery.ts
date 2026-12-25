import { useCallback, useEffect, useReducer } from "react";
import { subscribeOnCatalogChanges } from "../services/catalogManager";

type CatalogLoader<T> = (refresh: boolean) => Promise<T>;
/**
 * Режим работы с каталогом.
 *
 * - `idle` — активных запросов нет.
 * - `read` — чтение данных с возможностью использовать кеш.
 * - `refresh` — принудительное обновление кеша.
 */
type RequestType = "idle" | "read" | "refresh";

type CatalogQueryResult<T> = {
    /** Последние успешно загруженные данные. При обновлении могут относиться к предыдущим параметрам. */
    data: T | undefined;

    /** Ошибка последнего запроса. При запуске нового запроса сбрасывается в `null`. */
    error: Error | null;

    /** Выполняется загрузка или обновление данных. */
    isFetching: boolean;

    /** Запрос выполняется, а данных для отображения пока нет. */
    isPending: boolean;

    /** Принудительно обновляет данные или повторяет запрос после ошибки. */
    refresh: () => void;
};

type QueryState<T> = {
    requestType: RequestType;
    data: T | undefined;
    error: Error | null;
    lastLoader: CatalogLoader<T>;
};

type QueryAction<T> =
    | { type: "read" }
    | { type: "refresh" }
    | { type: "success"; loader: CatalogLoader<T>; data: T }
    | { type: "error"; loader: CatalogLoader<T>; error: Error };

function queryReducer<T>(state: QueryState<T>, action: QueryAction<T>): QueryState<T> {
    switch (action.type) {
        case "read":
            // Менеджер оповещает и инициатора запроса. Он уже получит данные через свой промис.
            if (state.requestType !== "idle") {
                return state;
            }
            return { ...state, requestType: "read", error: null };

        case "refresh":
            return { ...state, requestType: "refresh", error: null };

        case "success":
            return {
                requestType: "idle",
                data: action.data,
                error: null,
                lastLoader: action.loader,
            };

        case "error":
            return {
                requestType: "idle",
                // После сбоя обновления можно оставить данные только для тех же параметров.
                data: state.lastLoader === action.loader ? state.data : undefined,
                error: action.error,
                lastLoader: action.loader,
            };
    }
}

/**
 * Управляет загрузкой и обновлением данных каталога и обработкой ошибок.
 *
 * @typeParam T Тип данных, которые возвращает загрузчик.
 * @param loader Асинхронная функция чтения данных. Принимает флаг
 * принудительного обновления кеша.
 *
 * @remarks
 * Параметры запроса задаются в `loader`. Ссылка на функцию должна
 * оставаться стабильной, пока параметры не изменятся. Новая ссылка
 * запускает повторное чтение данных.
 *
 * Хук подписывается на изменения общего кеша и при необходимости
 * перечитывает данные с текущими параметрами. Результаты устаревших
 * запросов игнорируются.
 *
 * Во время запроса хук сохраняет предыдущие данные. При ошибке они
 * остаются доступны только для тех же параметров запроса.
 */
export function useCatalogQuery<T>(loader: CatalogLoader<T>): CatalogQueryResult<T> {
    const [state, dispatch] = useReducer(queryReducer<T>, {
        requestType: "read",
        data: undefined,
        error: null,
        lastLoader: loader,
    });

    // Новые параметры требуют чтения. Во время refresh менеджер присоединит
    // новый запрос к уже запущенному обновлению каталога.
    const requestType = state.requestType === "idle" && state.lastLoader !== loader
        ? "read"
        : state.requestType;

    useEffect(() => {
        return subscribeOnCatalogChanges(() => dispatch({ type: "read" }));
    }, []);

    useEffect(() => {
        if (requestType === "idle") {
            return;
        }

        let ignore = false;

        async function runQuery() {
            try {
                const data = await loader(requestType === "refresh");
                if (!ignore) {
                    dispatch({ type: "success", loader, data });
                }
            } catch (cause) {
                if (ignore) {
                    return;
                }

                const error = cause instanceof Error
                    ? cause
                    : new Error("Не удалось загрузить данные каталога", { cause });

                dispatch({ type: "error", loader, error });
            }
        }

        void runQuery();

        return () => {
            // Сам fetch может быть нужен другим экземплярам хука.
            ignore = true;
        };
    }, [loader, requestType]);

    const refresh = useCallback(() => dispatch({ type: "refresh" }), []);
    const isFetching = requestType !== "idle";

    return {
        data: state.data,
        error: isFetching ? null : state.error,
        isFetching,
        isPending: isFetching && state.data === undefined,
        refresh,
    };
}
