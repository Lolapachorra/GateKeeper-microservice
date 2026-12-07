import { AppError } from './app.error.js';
import { BusinessError } from './business.error.js';
import { ErrorCode } from './error-code.js';

describe('BusinessError', () => {
  it('should have status 422', () => {
    expect(new BusinessError('msg').getStatusCode()).toBe(422);
  });

  it('should be an instance of AppError', () => {
    expect(new BusinessError('msg')).toBeInstanceOf(AppError);
  });

  it('should return undefined for data and null for errorCode when omitted', () => {
    const err = new BusinessError('msg');

    expect(err.getData()).toBeUndefined();
    const body = err.toResponseBody() as Record<string, unknown>;
    expect(body.errorCode).toBeNull();
  });

  it('should store the errorCode and data when provided', () => {
    const data = { field: 'value' };
    const errorCode = ErrorCode.create('business', 'some_code');
    const err = new BusinessError('msg', errorCode, data);

    expect(err.getData()).toBe(data);
    const body = err.toResponseBody() as Record<string, unknown>;
    expect(body.errorCode).toBe('business.some_code');
  });

  it('should include error_code in toResponseBody when provided', () => {
    const errorCode = ErrorCode.create('business', 'some_code');
    const body = new BusinessError('msg', errorCode).toResponseBody() as Record<string, unknown>;

    expect(body.error_code).toBe('business.some_code');
  });

  it('should include data in toResponseBody when provided', () => {
    const data = { id: 1 };
    const body = new BusinessError('msg', undefined, data).toResponseBody() as Record<string, unknown>;

    expect(body.data).toEqual(data);
  });

  it('should not include error_code or data in toResponseBody when omitted', () => {
    const body = new BusinessError('msg').toResponseBody() as Record<string, unknown>;

    expect(body.error_code).toBeUndefined();
    expect(body.data).toBeUndefined();
  });
});
