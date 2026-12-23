import { useCallback, useEffect, useReducer } from "react";
import { getCategories, subscribeOnCatalogChanges } from "../services/catalogManager";

/**
 * Тип результата выполнения хука useCategories.
 */
type UseCategoriesResult = {
    data: string[] | undefined;
    error: Error | null;
    isFetching: boolean;
    isPending: boolean;
    refresh: () => void;
};

/**
 * Тип состояния хука.
 */
type CategoriesState = Omit<UseCategoriesResult, "refresh">;

/**
 * Тип action редуктора состояния хука.
 */
type CategoriesReducerAction = 
    | {
        type: "fetch";
    }
    | {
        type: "setData";
        data: string[];
    }
    | {
        type: "error";
        error: Error;
    }

/**
 * Начальное состояние загрузки.
 * 
 * @remarks isFetching и isPending выставлены в true,
 * так как при первом вызове хука должна начаться загрузка данных.
 */
const initState: CategoriesState = {
    data: undefined,
    error: null,
    isFetching: true,
    isPending: true,
};

/**
 * Редуктор состояния хука.
 * 
 * @remarks Сам редуктор не выполняет запросов к менеджеру данных каталога.
 * Он только меняет состояние хука.
 */
function categoriesStateReducer(prev: CategoriesState, action: CategoriesReducerAction): CategoriesState {
    switch (action.type) {
        case "fetch":
            return {
                ...prev,
                error: null,
                isFetching: true,
                isPending: prev.data === undefined,
            };

        case "setData":
            return {
                ...prev,
                data: action.data,
                error: null,
                isFetching: false,
                isPending: false,
            }

        case "error":
            return {
                ...prev,
                error: action.error,
                isFetching: false,
                isPending: false,
            };
    }
}

/**
 * Пользовательский хук для получения категорий товаров.
 */
export function useCategories(): UseCategoriesResult {
    const [ state, dispatch ] = useReducer(categoriesStateReducer, initState);

    const loadCategories = useCallback((params: {
        refresh: boolean;
        ignore: boolean;
    }) => {
        getCategories(params.refresh)
            .then(categories => {
                if (!params.ignore) {
                    dispatch({
                        type: "setData",
                        data: categories,
                    });
                }
            })
            .catch((error: unknown) => {
                if (!params.ignore) {
                    dispatch({
                        type: "error",
                        error: error instanceof Error ? error : new Error("Error: Products categories fetching error."),
                    });
                }
            });
    }, []);

    useEffect(() => {
        if (!state.isFetching) {
            return;
        }

        const params = {
            refresh: state.data !== undefined,
            ignore: false,
        }

        loadCategories(params);

        return () => {
            params.ignore = true;
        }

    }, [state.data, state.isFetching, loadCategories]);

    useEffect(() => {
        if (state.isFetching) {
            return;
        }

        const params = {
            refresh: false,
            ignore: false,
        }

        const unsubscribe = subscribeOnCatalogChanges(() => {
            loadCategories(params);
        });

        return () => {
            params.ignore = true;
            unsubscribe();
        };
    }, [state.isFetching, loadCategories]);

    return {
        ...state,
        refresh: () => dispatch({ type: "fetch" }),
    };
}