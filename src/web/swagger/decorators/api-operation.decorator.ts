import { applyDecorators, type Type } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

type ApiResponseType = Type<unknown> | [Type<unknown>];

type ApiResponseOptions = {
  status: number;
  description: string;
  type?: ApiResponseType;
};

type ApiOperationAndResponseOptions = {
  summary: string;
  /** Defaults to 200. */
  status?: number;
  description: string;
  type?: ApiResponseType;
  errorResponses?: ApiResponseOptions[];
};

export const ApiOperationAndResponse = ({
  summary,
  status = 200,
  description,
  type,
  errorResponses = [],
}: ApiOperationAndResponseOptions) =>
  applyDecorators(
    ApiOperation({ summary }),
    ApiResponse({ status, description, type }),
    ...errorResponses.map((error) => ApiResponse(error)),
  );
