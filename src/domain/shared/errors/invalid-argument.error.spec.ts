import { AppError } from './app.error.js';
import { InvalidArgumentError } from './invalid-argument.error.js';

describe('InvalidArgumentError', () => {
  it("should have status 400 and error label 'Invalid Argument'", () => {
    const err = new InvalidArgumentError('invalid');

    expect(err.getStatusCode()).toBe(400);
    expect(err.getError()).toBe('Invalid Argument');
  });

  it('should be an instance of AppError', () => {
    expect(new InvalidArgumentError('msg')).toBeInstanceOf(AppError);
  });

  it('should store the provided message', () => {
    expect(new InvalidArgumentError('bad value').message).toBe('bad value');
  });
});
