import { AppError } from './app.error.js';
import { BadRequestError } from './bad-request.error.js';

describe('BadRequestError', () => {
  it("should have status 400 and error label 'Bad Request'", () => {
    const err = new BadRequestError();

    expect(err.getStatusCode()).toBe(400);
    expect(err.getError()).toBe('Bad Request');
  });

  it('should use the default message when none is provided', () => {
    expect(new BadRequestError().message).toBe('Bad request.');
  });

  it('should accept a custom message', () => {
    expect(new BadRequestError('custom msg').message).toBe('custom msg');
  });

  it('should be an instance of AppError', () => {
    expect(new BadRequestError()).toBeInstanceOf(AppError);
  });
});
