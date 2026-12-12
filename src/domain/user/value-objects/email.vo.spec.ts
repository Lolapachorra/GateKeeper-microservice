import { UserErrorCode } from '../errors/user.error-codes.js';
import { Email } from './email.vo.js';

const errorCodeOf = (input: string) => {
  try {
    Email.create(input);
  } catch (error) {
    return (error as any).toResponseBody().errorCode;
  }
};

describe('Email', () => {
  it('trims and lowercases', () => {
    expect(Email.create('  Ada@Example.COM ').value).toBe('ada@example.com');
  });

  it.each(['', 'ada', 'ada@', '@example.com', 'ada@example', 'ada lovelace@example.com'])('rejects %j', (input) => {
    expect(errorCodeOf(input)).toBe(UserErrorCode.INVALID_EMAIL.toString());
  });

  it('accepts 255 characters and rejects 256', () => {
    const domain = '@example.com';
    const ofLength = (length: number) => 'a'.repeat(length - domain.length) + domain;

    expect(Email.create(ofLength(255)).value).toHaveLength(255);
    expect(errorCodeOf(ofLength(256))).toBe(UserErrorCode.EMAIL_TOO_LONG.toString());
  });

  it('compares by value, ignoring case', () => {
    expect(Email.create('ada@example.com').equals(Email.create('ADA@example.com'))).toBe(true);
    expect(Email.create('ada@example.com').equals(Email.create('bob@example.com'))).toBe(false);
  });

  it('restores a stored value without validating it', () => {
    expect(Email.restore('legacy').value).toBe('legacy');
  });

  it('serializes as a plain string', () => {
    expect(JSON.stringify({ email: Email.create('ada@example.com') })).toBe('{"email":"ada@example.com"}');
  });
});
