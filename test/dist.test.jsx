// Smoke test of the built files, both module formats, on the installed React.
import React from 'react';
import { createRequire } from 'node:module';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import esmDefault, * as esm from '../dist/react-onclickoutside.mjs';

const require = createRequire(import.meta.url);
const cjs = require('../dist/react-onclickoutside.cjs.js');

describe.each([
  ['esm', esmDefault, esm],
  ['cjs', cjs.default, cjs],
])(`dist (%s) on React ${React.version}`, (_name, onClickOutside, mod) => {
  it('exports the same API as upstream plus the hook', () => {
    expect(typeof onClickOutside).toBe('function');
    expect(mod.IGNORE_CLASS_NAME).toBe('ignore-react-onclickoutside');
    expect(typeof mod.useOnClickOutside).toBe('function');
  });

  it('does not reference findDOMNode', async () => {
    const { readFileSync } = await import('node:fs');
    for (const file of ['react-onclickoutside.mjs', 'react-onclickoutside.cjs.js']) {
      expect(readFileSync(`${process.cwd()}/dist/${file}`, 'utf8')).not.toMatch(/findDOMNode/);
    }
  });

  it('works end to end', () => {
    class Menu extends React.Component {
      handleClickOutside() {
        this.props.onOutside();
      }
      render() {
        return <div data-testid="menu" />;
      }
    }
    const Wrapped = onClickOutside(Menu);
    const onOutside = vi.fn();
    render(<Wrapped onOutside={onOutside} />);
    fireEvent.mouseDown(screen.getByTestId('menu'));
    fireEvent.mouseDown(document.body);
    expect(onOutside).toHaveBeenCalledTimes(1);
  });
});
