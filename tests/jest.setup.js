/**
 * Setup file run after the Jest test framework is installed.
 * Exposes the `jest` object as a global so that test files can call
 * jest.fn() / jest.useFakeTimers() without an explicit import when
 * running in ESM mode with --experimental-vm-modules.
 */

import { jest as jestGlobal } from '@jest/globals';

global.jest = jestGlobal;
