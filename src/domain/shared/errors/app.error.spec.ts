import { AppError } from './app.error.js';

class ConcreteError extends AppError {}

describe('AppError', () => {
  describe('constructor', () => {
    it('should set message, statusCode, error label and name', () => {
      const err = new ConcreteError('something failed', 418, "I'm a teapot");

      expect(err.message).toBe('something failed');
      expect(err.getStatusCode()).toBe(418);
      expect(err.getError()).toBe("I'm a teapot");
      expect(err.name).toBe('ConcreteError');
    });

    it("should default error label to 'Error' when omitted", () => {
      expect(new ConcreteError('msg', 400).getError()).toBe('Error');
    });

    it('should store previousError when provided', () => {
      const previous = new Error('root cause');
      expect(new ConcreteError('msg', 500, 'Error', previous).getPrevious()).toBe(previous);
    });

    it('should default previousError to null when omitted', () => {
      expect(new ConcreteError('msg', 400).getPrevious()).toBeNull();
    });

    it('should default shouldPrintInConsole to true', () => {
      expect(new ConcreteError('msg', 400).getShouldPrintInConsole()).toBe(true);
    });

    it('should be an instance of Error', () => {
      expect(new ConcreteError('msg', 400)).toBeInstanceOf(Error);
    });
  });

  describe('toResponseBody', () => {
    it('should normalise the error label to snake_case lowercase', () => {
      const body = new ConcreteError('msg', 400, 'Bad Request').toResponseBody();

      expect(body.error).toBe('bad_request');
    });

    it('should include statusCode, name, message and error_description', () => {
      const body = new ConcreteError('the message', 404, 'Not Found').toResponseBody();

      expect(body.statusCode).toBe(404);
      expect(body.name).toBe('ConcreteError');
      expect(body.message).toBe('the message');
      expect(body.error_description).toBe('the message');
    });

    it('should include cause for 500 errors with a previousError', () => {
      const previous = new Error('db timeout');
      const body = new ConcreteError('Internal', 500, 'Error', previous).toResponseBody() as Record<string, unknown>;

      expect(body.cause).toBe('db timeout');
    });

    it('should not include cause for 500 errors without a previousError', () => {
      const body = new ConcreteError('Internal', 500, 'Error').toResponseBody() as Record<string, unknown>;

      expect(body.cause).toBeUndefined();
    });

    it('should not include cause for non-500 errors even with a previousError', () => {
      const body = new ConcreteError('Bad', 400, 'Error', new Error('original')).toResponseBody() as Record<
        string,
        unknown
      >;

      expect(body.cause).toBeUndefined();
    });
  });
});
