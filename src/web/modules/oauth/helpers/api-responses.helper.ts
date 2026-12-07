import { OAuthErrorResponseDto } from '../dto/index.js';

export const FORM = 'application/x-www-form-urlencoded';

export const badRequest = { status: 400, description: 'OAuth error', type: OAuthErrorResponseDto };
export const invalidClient = { status: 401, description: 'invalid_client', type: OAuthErrorResponseDto };
