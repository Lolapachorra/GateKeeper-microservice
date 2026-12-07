import { AppError } from './app.error.js';
import { NotFoundError } from './not-found.error.js';

describe('NotFoundError', () => {
  it("should have status 404 and error label 'Not Found'", () => {
    const err = new NotFoundError();

    expect(err.getStatusCode()).toBe(404);
    expect(err.getError()).toBe('Not Found');
  });

  it('should be an instance of AppError', () => {
    expect(new NotFoundError()).toBeInstanceOf(AppError);
  });

  it('should use the default message when none is provided', () => {
    expect(new NotFoundError().message).toBe('Resource not found');
  });

  it('should accept a custom message', () => {
    expect(new NotFoundError('contract not found').message).toBe('contract not found');
  });
});
