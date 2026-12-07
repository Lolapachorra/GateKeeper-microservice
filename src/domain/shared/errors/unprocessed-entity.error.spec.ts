import { AppError } from './app.error.js';
import { UnprocessedEntityError } from './unprocessed-entity.error.js';

describe('UnprocessedEntityError', () => {
  it("should have status 422 and error label 'Unprocessable Entity'", () => {
    const err = new UnprocessedEntityError(['invalid field']);

    expect(err.getStatusCode()).toBe(422);
    expect(err.getError()).toBe('Unprocessable Entity');
  });

  it('should be an instance of AppError', () => {
    expect(new UnprocessedEntityError(['msg'])).toBeInstanceOf(AppError);
  });

  it('should use the first error as the message', () => {
    expect(new UnprocessedEntityError(['first', 'second']).message).toBe('first');
  });

  it('should use fallback message when errors array is empty', () => {
    expect(new UnprocessedEntityError([]).message).toBe('Validation error');
  });

  it('should return all errors from getErrors', () => {
    const errors = ['err1', 'err2', 'err3'];
    expect(new UnprocessedEntityError(errors).getErrors()).toEqual(errors);
  });

  it('should include errors array in toResponseBody', () => {
    const errors = ['field is required', 'value is invalid'];
    const body = new UnprocessedEntityError(errors).toResponseBody() as Record<string, unknown>;

    expect(body.errors).toEqual(errors);
  });
});
