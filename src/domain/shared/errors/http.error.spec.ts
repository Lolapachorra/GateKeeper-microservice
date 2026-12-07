import { AppError } from './app.error.js';
import { HttpError } from './http.error.js';

describe('HttpError', () => {
  it('should extend AppError', () => {
    expect(new HttpError('msg', 502, 'Bad Gateway')).toBeInstanceOf(AppError);
  });

  it('should store statusCode, error label and message', () => {
    const err = new HttpError('gateway error', 502, 'Bad Gateway');

    expect(err.getStatusCode()).toBe(502);
    expect(err.getError()).toBe('Bad Gateway');
    expect(err.message).toBe('gateway error');
  });
});
