import { afterEach, beforeEach, expect } from 'vitest';
import { cleanup } from '@testing-library/react';
import React from 'react';

// Any console.error or console.warn fails the test, unless the test said
// up front which message it expects with allowConsole(/pattern/).
const logged = [];
const allowed = [];
const original = { error: console.error, warn: console.warn };

for (const level of ['error', 'warn']) {
  console[level] = (...args) => {
    const text = args.map(a => (a instanceof Error ? a.message : String(a))).join(' ');
    if (allowed.some(re => re.test(text))) return;
    logged.push(`console.${level}: ${text}`);
  };
}

globalThis.allowConsole = re => {
  allowed.push(re);
};

globalThis.REACT_MAJOR = Number(React.version.split('.')[0]);

beforeEach(() => {
  logged.length = 0;
  allowed.length = 0;
});

afterEach(() => {
  cleanup();
  if (logged.length) {
    const messages = logged.splice(0).join('\n');
    expect.fail(`Test logged to the console:\n${messages}`);
  }
});

export { original };
