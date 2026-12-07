import { AppError } from './app.error.js';
import { DatabaseError } from './database.error.js';

describe('DatabaseError', () => {
  it("should have status 500 and error label 'Database Error'", () => {
    const err = new DatabaseError('connection failed');

    expect(err.getStatusCode()).toBe(500);
    expect(err.getError()).toBe('Database Error');
  });

  it('should be an instance of AppError', () => {
    expect(new DatabaseError('msg')).toBeInstanceOf(AppError);
  });

  it('should store previousError when provided', () => {
    const previous = new Error('timeout');
    expect(new DatabaseError('db fail', previous).getPrevious()).toBe(previous);
  });

  it('should default previousError to null when omitted', () => {
    expect(new DatabaseError('db fail').getPrevious()).toBeNull();
  });
});
