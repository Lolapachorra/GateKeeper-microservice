import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseSchema {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;
}
