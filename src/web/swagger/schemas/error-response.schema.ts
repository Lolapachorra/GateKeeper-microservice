import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorResponseSchema {
  @ApiProperty({ example: 'not_found' })
  error!: string;

  @ApiProperty({ example: 'NotFoundError' })
  name!: string;

  @ApiProperty({ example: 404 })
  statusCode!: number;

  @ApiProperty({ example: 'Resource not found' })
  error_description!: string;

  @ApiProperty({ example: 'Resource not found' })
  message!: string;

  @ApiProperty({ type: String, nullable: true, example: null, description: 'Código no formato `scope.code`' })
  errorCode!: string | null;

  @ApiPropertyOptional({ type: [String], description: 'Presente apenas em erros de validação (422)' })
  errors?: string[];
}
