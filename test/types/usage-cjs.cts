// CommonJS consumers: require() returns { default, IGNORE_CLASS_NAME, useOnClickOutside }.
import * as React from "react";
import onClickOutsideModule = require("react-onclickoutside-next");

class Menu extends React.Component {
    handleClickOutside() {}
    render() {
        return React.createElement("div");
    }
}
const Wrapped = onClickOutsideModule.default(Menu);
const name: string = onClickOutsideModule.IGNORE_CLASS_NAME;
const hook: typeof onClickOutsideModule.useOnClickOutside = onClickOutsideModule.useOnClickOutside;
export { Wrapped, name, hook };
