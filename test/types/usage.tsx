import * as React from "react";
import onClickOutside, {
    IGNORE_CLASS_NAME,
    InjectedOnClickOutProps,
    useOnClickOutside,
} from "react-onclickoutside-next";

// Class component with an instance handler, as in the upstream README.
interface MenuProps {
    label: string;
}
class Menu extends React.Component<MenuProps & InjectedOnClickOutProps> {
    handleClickOutside = (_evt: React.MouseEvent) => {
        this.props.disableOnClickOutside();
    };
    render() {
        return <div>{this.props.label}</div>;
    }
}
const WrappedMenu = onClickOutside(Menu);
const a = <WrappedMenu label="x" eventTypes={["click", "touchend"]} outsideClickIgnoreClass="skip" preventDefault />;
const b = <WrappedMenu label="x" eventTypes="click" disableOnClickOutside excludeScrollbar stopPropagation />;
// @ts-expect-error label is required
const c = <WrappedMenu />;
const ref = React.createRef<InstanceType<typeof WrappedMenu>>();
const d = <WrappedMenu label="x" ref={ref} />;
ref.current?.getInstance().handleClickOutside;

// Function component handled through the prop, using the new outsideClickRef.
function Panel(props: { title: string; outsideClickRef?: (node: Element | null) => void }) {
    return <section ref={props.outsideClickRef}>{props.title}</section>;
}
const WrappedPanel = onClickOutside(Panel);
const e = <WrappedPanel title="t" handleClickOutside={() => {}} />;

// Config object with the options the runtime supports.
const Configured = onClickOutside(Menu, {
    excludeScrollbar: true,
    handleClickOutside: (instance: Menu) => instance.handleClickOutside,
    setClickOutsideRef: () => (instance: Menu) => null,
});

const ignore: "ignore-react-onclickoutside" = IGNORE_CLASS_NAME;

function Hooked() {
    const box = React.useRef<HTMLDivElement>(null);
    const other = React.useRef<HTMLSpanElement | null>(null);
    useOnClickOutside(box, (event) => event.type);
    useOnClickOutside([box, other], () => {}, { eventTypes: ["click"], disabled: false, excludeScrollbar: true });
    // @ts-expect-error unknown option
    useOnClickOutside(box, () => {}, { nope: true });
    return <div ref={box} />;
}

export { a, b, c, d, e, Configured, ignore, Hooked };
