import { randomUUIDv7 } from 'node:crypto';
import { Serializable } from '@/domain/shared/interfaces/serializable.js';
import { BusinessError } from '../../shared/errors/business.error.js';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { GrantType } from '../enums/grant-type.js';
import { OAuthError } from '../errors/oauth.error.js';
import { OAuthClientErrorCode as Code } from '../errors/oauth-client.error-codes.js';
import { ScopeHelper } from '../helpers/scope.helper.js';
import { ClientBranding } from '../value-objects/client-branding.vo.js';

const CLIENT_ID_MAX_LENGTH = 100;
const NAME_MAX_LENGTH = 255;

export type OAuthClientProps = {
  id: string;
  clientId: string;
  clientSecretHash: string | null;
  name: string;
  redirectUris: readonly string[];
  grantTypes: readonly GrantType[];
  scopes: readonly string[];
  branding?: ClientBranding;
  createdAt: Date;
};

type CreateProps = Omit<OAuthClientProps, 'id' | 'createdAt'>;

export class OAuthClient implements Serializable {
  private readonly _id: string;
  private readonly _clientId: string;
  private readonly _clientSecretHash: string | null;
  private readonly _name: string;
  private readonly _redirectUris: readonly string[];
  private readonly _grantTypes: readonly GrantType[];
  private readonly _scopes: readonly string[];
  private readonly _branding: ClientBranding;
  private readonly _createdAt: Date;

  private constructor(props: OAuthClientProps) {
    this._id = props.id;
    this._clientId = props.clientId;
    this._clientSecretHash = props.clientSecretHash;
    this._name = props.name;
    this._redirectUris = [...props.redirectUris];
    this._grantTypes = [...props.grantTypes];
    this._scopes = [...props.scopes];
    this._branding = props.branding ?? ClientBranding.empty();
    this._createdAt = props.createdAt;
  }

  public static create(props: CreateProps): OAuthClient {
    OAuthClient.assertWellFormed(props);
    OAuthClient.assertRules(props);
    return new OAuthClient({ ...props, id: randomUUIDv7(), createdAt: new Date() });
  }

  public static restore(props: OAuthClientProps): OAuthClient {
    return new OAuthClient(props);
  }

  private static assertWellFormed(props: CreateProps): void {
    if (!props.clientId.trim()) {
      throw new InvalidArgumentError('client_id is required.', Code.CLIENT_ID_REQUIRED);
    }
    if (props.clientId.length > CLIENT_ID_MAX_LENGTH) {
      throw new InvalidArgumentError(
        `client_id must have at most ${CLIENT_ID_MAX_LENGTH} characters.`,
        Code.CLIENT_ID_TOO_LONG,
      );
    }
    // Tokens tell users from clients by comparing `sub` with `client_id`; a
    // numeric client_id could equal a user id.
    if (/^\d+$/.test(props.clientId)) {
      throw new InvalidArgumentError('client_id cannot be only digits.', Code.CLIENT_ID_NUMERIC);
    }
    if (!props.name.trim()) {
      throw new InvalidArgumentError('name is required.', Code.NAME_REQUIRED);
    }
    if (props.name.length > NAME_MAX_LENGTH) {
      throw new InvalidArgumentError(`name must have at most ${NAME_MAX_LENGTH} characters.`, Code.NAME_TOO_LONG);
    }
    for (const uri of props.redirectUris) {
      if (!URL.canParse(uri) || new URL(uri).hash) {
        throw new InvalidArgumentError(
          `Invalid redirect URI "${uri}": it must be an absolute URL without a fragment.`,
          Code.INVALID_REDIRECT_URI,
        );
      }
    }
  }

  private static assertRules(props: CreateProps): void {
    const has = (grant: GrantType) => props.grantTypes.includes(grant);

    if (props.grantTypes.length === 0) {
      throw new BusinessError('A client needs at least one grant type.', Code.GRANT_TYPE_REQUIRED);
    }
    if (has(GrantType.AUTHORIZATION_CODE) && props.redirectUris.length === 0) {
      throw new BusinessError('authorization_code needs at least one redirect URI.', Code.REDIRECT_URI_REQUIRED);
    }
    if (props.clientSecretHash === null && has(GrantType.CLIENT_CREDENTIALS)) {
      throw new BusinessError(
        'Public clients (no secret) cannot use client_credentials.',
        Code.PUBLIC_CLIENT_CREDENTIALS,
      );
    }
    if (has(GrantType.REFRESH_TOKEN) && !has(GrantType.AUTHORIZATION_CODE)) {
      throw new BusinessError(
        'refresh_token needs authorization_code: only that grant issues refresh tokens.',
        Code.REFRESH_TOKEN_WITHOUT_AUTHORIZATION_CODE,
      );
    }
  }

  get id() {
    return this._id;
  }
  get clientId() {
    return this._clientId;
  }
  get clientSecretHash() {
    return this._clientSecretHash;
  }
  get name() {
    return this._name;
  }
  get redirectUris(): readonly string[] {
    return this._redirectUris;
  }
  get grantTypes(): readonly GrantType[] {
    return this._grantTypes;
  }
  get scopes(): readonly string[] {
    return this._scopes;
  }
  get branding(): ClientBranding {
    return this._branding;
  }
  get createdAt() {
    return this._createdAt;
  }

  withBranding(branding: ClientBranding): OAuthClient {
    return new OAuthClient({ ...this.toProps(), branding });
  }

  private toProps(): OAuthClientProps {
    return {
      id: this._id,
      clientId: this._clientId,
      clientSecretHash: this._clientSecretHash,
      name: this._name,
      redirectUris: this._redirectUris,
      grantTypes: this._grantTypes,
      scopes: this._scopes,
      branding: this._branding,
      createdAt: this._createdAt,
    };
  }

  get isConfidential(): boolean {
    return this._clientSecretHash !== null;
  }

  allowsGrant(grantType: GrantType): boolean {
    return this._grantTypes.includes(grantType);
  }

  allowsRedirectUri(redirectUri: string): boolean {
    return this._redirectUris.includes(redirectUri);
  }

  resolveScope(requested: string | undefined): string[] {
    if (requested === undefined) return [...this._scopes];

    const scopes = ScopeHelper.parseScope(requested);
    const unknown = scopes.filter((s) => !this._scopes.includes(s));
    if (unknown.length > 0) {
      throw OAuthError.invalidScope(`Scope not allowed for this client: ${unknown.join(' ')}`);
    }
    return scopes;
  }

  toJSON() {
    return {
      id: this._id,
      clientId: this._clientId,
      name: this._name,
      redirectUris: [...this._redirectUris],
      grantTypes: [...this._grantTypes],
      scopes: [...this._scopes],
      branding: this._branding.toJSON(),
      createdAt: this._createdAt,
    };
  }
}
