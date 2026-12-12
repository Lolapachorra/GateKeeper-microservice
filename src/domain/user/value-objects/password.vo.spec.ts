import { inspect } from 'node:util';
import { UserErrorCode } from '../errors/user.error-codes.js';
import { Password } from './password.vo.js';

const errorCodeOf = (input: string) => {
  try {
    Password.create(input);
  } catch (error) {
    return (error as any).toResponseBody().errorCode;
  }
};

describe('Password', () => {
  it.each([8, 255])('accepts %i characters', (length) => {
    expect(Password.create('p'.repeat(length)).value).toHaveLength(length);
  });

  it('rejects fewer than 8 characters', () => {
    expect(errorCodeOf('1234567')).toBe(UserErrorCode.PASSWORD_TOO_SHORT.toString());
  });

  it('rejects more than 255 characters', () => {
    expect(errorCodeOf('p'.repeat(256))).toBe(UserErrorCode.PASSWORD_TOO_LONG.toString());
  });

  it('keeps spaces and case exactly as typed', () => {
    expect(Password.create('  Pass Word ').value).toBe('  Pass Word ');
  });

  it('never leaks the value in logs, strings or JSON', () => {
    const password = Password.create('correct-password');
    expect(`${password}${JSON.stringify({ password })}${inspect(password)}`).not.toContain('correct-password');
  });
});
