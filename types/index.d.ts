// Type definitions for react-onclickoutside-next.
// Based on @types/react-onclickoutside 6.7 from DefinitelyTyped
// (MIT, Copyright (c) Microsoft Corporation), extended with the options the
// runtime already supported, the outsideClickRef prop and the hook.

import * as React from "react";

export const IGNORE_CLASS_NAME: "ignore-react-onclickoutside";

export interface HandleClickOutside<T> {
    handleClickOutside: React.MouseEventHandler<T>;
}

export interface ConfigObject {
    handleClickOutside?: HandleClickOutside<any>["handleClickOutside"] | ((instance: any) => (event: any) => void) | undefined;
    excludeScrollbar?: boolean | undefined;
    /** Pass an `outsideClickRef` prop to the wrapped component (see InjectedOnClickOutProps). */
    outsideClickRef?: boolean | undefined;
    /** Return a function that maps the wrapped instance to the DOM node that counts as "inside". */
    setClickOutsideRef?: (() => (instance: any) => Element | null | undefined) | undefined;
}

export interface InjectedOnClickOutProps {
    disableOnClickOutside(): void;
    enableOnClickOutside(): void;
    /**
     * Only passed when the config has `outsideClickRef: true`. Attach it to the
     * element that counts as "inside". Without it the HOC uses the first DOM
     * node the component renders, like findDOMNode did.
     */
    outsideClickRef?: (node: Element | null) => void;
}
export type WithoutInjectedClickOutProps<P> = Pick<P, Exclude<keyof P, keyof InjectedOnClickOutProps>>;

export interface AdditionalProps {
    handleClickOutside?: HandleClickOutside<any>["handleClickOutside"] | undefined;
    excludeScrollbar?: boolean | undefined;
    disableOnClickOutside?: boolean | undefined;
    eventTypes?: string | string[] | undefined;
    outsideClickIgnoreClass?: string | undefined;
    preventDefault?: boolean | undefined;
    stopPropagation?: boolean | undefined;
}

export type ComponentConstructor<P> = React.ComponentType<P>;

export interface ClickOutComponentClass<P> extends React.ComponentClass<P> {
    new(props: P, context?: any): React.Component<P, React.ComponentState> & HandleClickOutside<any>;
}

export type OnClickOutProps<P> = WithoutInjectedClickOutProps<P> & AdditionalProps;

export interface WrapperClass<P, C> {
    new(): WrapperInstance<P, C>;
    displayName: string;
    getClass(): C;
}

export interface WrapperInstance<P, C>
    extends React.Component<OnClickOutProps<React.JSX.LibraryManagedAttributes<C, P>>>
{
    getInstance(): C extends React.ComponentClass<any> ? InstanceType<C> : never;
    enableOnClickOutside(): void;
    disableOnClickOutside(): void;
}

type PropsOf<T> = T extends (
    props: infer P,
    context?: any,
) => React.ReactNode // Try to infer for function components
    ? P
    : T extends new(props: infer P, context?: any) => React.Component // Otherwise try to infer for classes
        ? P
    : never;

export default function OnClickOut<
    C extends ComponentConstructor<P> | ClickOutComponentClass<P>,
    P = PropsOf<C>,
>(component: C, config?: ConfigObject): WrapperClass<P, C>;

export type ClickOutsideTarget = React.RefObject<Element | null> | Element | null | undefined;

export interface UseOnClickOutsideOptions {
    /** Defaults to ["mousedown", "touchstart"]. */
    eventTypes?: string | string[] | undefined;
    /** Clicks on elements with this class (or inside them) are ignored. */
    outsideClickIgnoreClass?: string | undefined;
    preventDefault?: boolean | undefined;
    stopPropagation?: boolean | undefined;
    excludeScrollbar?: boolean | undefined;
    /** Stop listening while true. */
    disabled?: boolean | undefined;
}

export function useOnClickOutside(
    refs: ClickOutsideTarget | readonly ClickOutsideTarget[],
    handler: (event: Event) => void,
    options?: UseOnClickOutsideOptions,
): void;
