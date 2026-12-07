import { AppError } from './app.error.js';
import { ForbiddenError } from './forbidden.error.js';

describe('ForbiddenError', () => {
  it("should have status 403 and error label 'Forbidden'", () => {
    const err = new ForbiddenError();

    expect(err.getStatusCode()).toBe(403);
    expect(err.getError()).toBe('Forbidden');
  });

  it('should be an instance of AppError', () => {
    expect(new ForbiddenError()).toBeInstanceOf(AppError);
  });

  it('should use the default message when none is provided', () => {
    expect(new ForbiddenError().message).toBe('Forbidden.');
  });

  it('should accept a custom message', () => {
    expect(new ForbiddenError('no access').message).toBe('no access');
  });
});
