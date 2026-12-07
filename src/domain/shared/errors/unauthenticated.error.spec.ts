import { AppError } from './app.error.js';
import { UnauthenticatedError } from './unauthenticated.error.js';

describe('UnauthenticatedError', () => {
  it("should have status 401 and error label 'Unauthorized'", () => {
    const err = new UnauthenticatedError();

    expect(err.getStatusCode()).toBe(401);
    expect(err.getError()).toBe('Unauthorized');
  });

  it('should be an instance of AppError', () => {
    expect(new UnauthenticatedError()).toBeInstanceOf(AppError);
  });

  it('should set shouldPrintInConsole to false', () => {
    expect(new UnauthenticatedError().getShouldPrintInConsole()).toBe(false);
  });

  it('should use the default message when none is provided', () => {
    expect(new UnauthenticatedError().message).toBe('Unauthorized.');
  });

  it('should accept a custom message', () => {
    expect(new UnauthenticatedError('token expired').message).toBe('token expired');
  });
});
