import { escapeLikePattern } from './typeorm-user.repository.js';

describe('escapeLikePattern', () => {
  it('escapes the (I)LIKE wildcards and the escape character', () => {
    expect(escapeLikePattern('a_b%c\\d@x.com')).toBe('a\\_b\\%c\\\\d@x.com');
  });

  it('leaves ordinary e-mails untouched', () => {
    expect(escapeLikePattern('ada@example.com')).toBe('ada@example.com');
  });
});
