import { describe, expect, it } from 'vitest';
import { APP_TITLE } from './app';

describe('app', () => {
  it('has the project title', () => {
    expect(APP_TITLE).toBe('诗中有色');
  });
});
