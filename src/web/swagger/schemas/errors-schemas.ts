import { ErrorResponseSchema } from './error-response.schema.js';

export const BadRequestErrorSchema = {
  status: 400,
  description: 'Requisição inválida',
  type: ErrorResponseSchema,
};

export const ConflictErrorSchema = {
  status: 409,
  description: 'Conflito com um recurso existente',
  type: ErrorResponseSchema,
};

export const NotFoundErrorSchema = {
  status: 404,
  description: 'Recurso não encontrado',
  type: ErrorResponseSchema,
};

export const UnauthorizedErrorSchema = {
  status: 401,
  description: 'Não autorizado',
  type: ErrorResponseSchema,
};

export const UnprocessableENtityErrorSchema = {
  status: 422,
  description: 'Entidade não processada (erro de validação)',
  type: ErrorResponseSchema,
};

export const InternalErrorSchema = {
  status: 500,
  description: 'Erro interno do servidor',
  type: ErrorResponseSchema,
};
