import { AppError } from './app.error.js';
import { ConflictError } from './conflict.error.js';

describe('ConflictError', () => {
  it("should have status 409 and error label 'Conflict'", () => {
    const err = new ConflictError('conflict');

    expect(err.getStatusCode()).toBe(409);
    expect(err.getError()).toBe('Conflict');
  });

  it('should be an instance of AppError', () => {
    expect(new ConflictError('msg')).toBeInstanceOf(AppError);
  });
});
