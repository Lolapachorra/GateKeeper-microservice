import { ScopeHelper } from './scope.helper.js';

describe('parseScope', () => {
  it.each([undefined, null, ''])('returns an empty list for %j', (input) => {
    expect(ScopeHelper.parseScope(input)).toEqual([]);
  });

  it('splits on spaces', () => {
    expect(ScopeHelper.parseScope('read write')).toEqual(['read', 'write']);
  });

  it('ignores repeated spaces', () => {
    expect(ScopeHelper.parseScope('  read   write ')).toEqual(['read', 'write']);
  });

  it('removes duplicates, keeping the first occurrence order', () => {
    expect(ScopeHelper.parseScope('write read write')).toEqual(['write', 'read']);
  });
});

describe('formatScope', () => {
  it('joins with a single space', () => {
    expect(ScopeHelper.formatScope(['read', 'write'])).toBe('read write');
  });

  it('returns an empty string for no scopes', () => {
    expect(ScopeHelper.formatScope([])).toBe('');
  });

  it('round-trips with parseScope', () => {
    expect(ScopeHelper.parseScope(ScopeHelper.formatScope(['a', 'b']))).toEqual(['a', 'b']);
  });
});
