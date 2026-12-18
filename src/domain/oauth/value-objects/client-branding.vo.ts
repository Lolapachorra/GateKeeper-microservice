import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { OAuthClientErrorCode as Code } from '../errors/oauth-client.error-codes.js';

export type ClientBrandingProps = {
  logoUrl: string | null;
  primaryColor: string | null;
  backgroundColor: string | null;
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

export class ClientBranding {
  public static readonly LOGO_URL_MAX_LENGTH = 2048;

  private constructor(private readonly props: ClientBrandingProps) {}

  public static create(input: ClientBrandingProps): ClientBranding {
    const logoUrl = input.logoUrl?.trim() || null;
    if (logoUrl !== null) ClientBranding.assertLogoUrl(logoUrl);

    return new ClientBranding({
      logoUrl,
      primaryColor: ClientBranding.color(input.primaryColor, 'primaryColor'),
      backgroundColor: ClientBranding.color(input.backgroundColor, 'backgroundColor'),
    });
  }

  public static restore(props: ClientBrandingProps): ClientBranding {
    return new ClientBranding({ ...props });
  }

  public static empty(): ClientBranding {
    return new ClientBranding({
      logoUrl: null,
      primaryColor: null,
      backgroundColor: null,
    });
  }

  private static color(value: string | null, field: string): string | null {
    const color = value?.trim().toLowerCase() || null;
    if (color !== null && !HEX_COLOR.test(color)) {
      throw new InvalidArgumentError(`${field} must be a hex color like #1a2b3c.`, Code.INVALID_COLOR);
    }
    return color;
  }

  private static assertLogoUrl(value: string): void {
    if (value.length > ClientBranding.LOGO_URL_MAX_LENGTH || !URL.canParse(value))
      throw new InvalidArgumentError('logoUrl must be a valid URL.', Code.INVALID_LOGO_URL);
    const url = new URL(value);
    const isLocalHttp = url.protocol === 'http:' && LOCAL_HOSTNAMES.has(url.hostname);
    if ((url.protocol !== 'https:' && !isLocalHttp) || url.username || url.password)
      throw new InvalidArgumentError(
        'logoUrl must be an https URL (http is accepted only for localhost).',
        Code.INVALID_LOGO_URL,
      );
  }

  get logoUrl(): string | null {
    return this.props.logoUrl;
  }

  get primaryColor(): string | null {
    return this.props.primaryColor;
  }

  get backgroundColor(): string | null {
    return this.props.backgroundColor;
  }

  with(changes: Partial<ClientBrandingProps>): ClientBranding {
    return ClientBranding.create({ ...this.props, ...changes });
  }

  toJSON(): ClientBrandingProps {
    return { ...this.props };
  }
}
