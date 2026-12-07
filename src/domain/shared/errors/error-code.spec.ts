import { ErrorCode } from './error-code.js';

describe('ErrorCode', () => {
  describe('create', () => {
    it('should expose the given scope and code', () => {
      const errorCode = ErrorCode.create('business', 'some_code');

      expect(errorCode.scope).toBe('business');
      expect(errorCode.code).toBe('some_code');
    });

    it('should keep independent instances for different calls', () => {
      const a = ErrorCode.create('business', 'code_a');
      const b = ErrorCode.create('auth', 'code_b');

      expect(a.scope).toBe('business');
      expect(a.code).toBe('code_a');
      expect(b.scope).toBe('auth');
      expect(b.code).toBe('code_b');
    });
  });

  describe('toString', () => {
    it('should join scope and code with a dot', () => {
      const errorCode = ErrorCode.create('create_sheet', 'contract_not_found');

      expect(errorCode.toString()).toBe('create_sheet.contract_not_found');
    });

    it('should be used implicitly on string interpolation', () => {
      const errorCode = ErrorCode.create('business', 'some_code');

      expect(`${errorCode}`).toBe('business.some_code');
    });
  });

  describe('toJSON', () => {
    it("should return the same 'scope.code' string as toString", () => {
      const errorCode = ErrorCode.create('business', 'some_code');

      expect(errorCode.toJSON()).toBe('business.some_code');
      expect(errorCode.toJSON()).toBe(errorCode.toString());
    });

    it('should be used implicitly by JSON.stringify', () => {
      const errorCode = ErrorCode.create('business', 'some_code');

      expect(JSON.stringify({ errorCode })).toBe('{"errorCode":"business.some_code"}');
    });
  });
});
