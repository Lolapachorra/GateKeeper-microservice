import { Type } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

type ApiResponseSchema = string | Function | Type<unknown> | [Function];

export const ApiOperationAndResponse = (
  summary: string,
  status: number,
  description: string,
  type?: ApiResponseSchema,
  errorResponses: {
    status: number;
    description: string;
    type?: ApiResponseSchema;
  }[] = [],
) => {
  return (target: any, key: string, descriptor: PropertyDescriptor) => {
    ApiOperation({ summary })(target, key, descriptor);

    if (type) {
      ApiResponse({ status, description, type })(target, key, descriptor);
    } else {
      ApiResponse({ status, description })(target, key, descriptor);
    }

    errorResponses.forEach((error) => {
      const errorResponseOptions: any = {
        status: error.status,
        description: error.description,
      };
      if (error.type || type) {
        errorResponseOptions.type = error.type || type;
      }
      ApiResponse(errorResponseOptions)(target, key, descriptor);
    });
  };
};
