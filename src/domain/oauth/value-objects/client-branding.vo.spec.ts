import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { OAuthClientErrorCode } from '../errors/oauth-client.error-codes.js';
import { ClientBranding } from './client-branding.vo.js';

const NONE = { logoUrl: null, primaryColor: null, backgroundColor: null };

describe('ClientBranding', () => {
  it('keeps null values as null', () => {
    expect(ClientBranding.create(NONE).toJSON()).toEqual(NONE);
    expect(ClientBranding.create({ ...NONE, primaryColor: '#3b82f6' }).backgroundColor).toBeNull();
  });

  it('normalizes colors to lowercase and trims the logo URL', () => {
    const branding = ClientBranding.create({
      primaryColor: ' #3B82F6 ',
      backgroundColor: '#FFFFFF',
      logoUrl: ' https://cdn.example.com/logo.png ',
    });

    expect(branding.toJSON()).toEqual({
      logoUrl: 'https://cdn.example.com/logo.png',
      primaryColor: '#3b82f6',
      backgroundColor: '#ffffff',
    });
  });

  it('treats empty values as not given', () => {
    expect(ClientBranding.create({ logoUrl: '  ', primaryColor: '', backgroundColor: ' ' }).toJSON()).toEqual(
      ClientBranding.empty().toJSON(),
    );
  });

  it('removes a value set to null with `with`', () => {
    const branding = ClientBranding.create({
      ...NONE,
      primaryColor: '#111111',
      logoUrl: 'https://cdn.example.com/logo.png',
    });

    expect(branding.with({ primaryColor: null, logoUrl: null }).toJSON()).toEqual(ClientBranding.empty().toJSON());
  });

  it.each(['red', '#fff', '#12345g', '#1234567', 'rgb(0,0,0)', '#123456;}body{x:y'])(
    'rejects the color %j',
    (primaryColor) => {
      const error = (() => {
        try {
          ClientBranding.create({ ...NONE, primaryColor });
        } catch (e) {
          return e as InvalidArgumentError;
        }
      })();
      expect(error).toBeInstanceOf(InvalidArgumentError);
      expect(error?.toResponseBody().errorCode).toBe(OAuthClientErrorCode.INVALID_COLOR.toString());
    },
  );

  it.each([
    'http://cdn.example.com/logo.png',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'https://user:pass@cdn.example.com/logo.png',
    'not a url',
    `https://cdn.example.com/${'a'.repeat(2048)}`,
  ])('rejects the logo URL %j', (logoUrl) => {
    expect(() => ClientBranding.create({ ...NONE, logoUrl })).toThrow(InvalidArgumentError);
  });

  it.each(['http://localhost:3000/logo.png', 'http://127.0.0.1/logo.png', 'https://cdn.example.com/logo.png'])(
    'accepts the logo URL %j',
    (logoUrl) => {
      expect(ClientBranding.create({ ...NONE, logoUrl }).logoUrl).toBe(logoUrl);
    },
  );

  it('validates the changes made with `with`', () => {
    const branding = ClientBranding.create({ ...NONE, primaryColor: '#111111' });

    expect(branding.with({ backgroundColor: '#222222' }).toJSON()).toMatchObject({
      primaryColor: '#111111',
      backgroundColor: '#222222',
    });
    expect(() => branding.with({ primaryColor: 'blue' })).toThrow(InvalidArgumentError);
  });
});
