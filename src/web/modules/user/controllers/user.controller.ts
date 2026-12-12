import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RegisterUserUseCase } from '../../../../application/user/register-user.usecase.js';
import { ApiOperationAndResponse } from '../../../swagger/decorators/api-operation.decorator.js';
import { BadRequestErrorSchema, ConflictErrorSchema } from '../../../swagger/schemas/errors-schemas.js';
import { RegisterUserRequestDto } from '../dto/index.js';

@ApiTags('User')
@Controller('users')
export class UserController {
  constructor(private readonly registerUser: RegisterUserUseCase) {}

  @Post()
  @ApiOperationAndResponse({
    summary: 'Register a user',
    status: 201,
    description: 'Created',
    errorResponses: [BadRequestErrorSchema, ConflictErrorSchema],
  })
  async register(@Body() body: RegisterUserRequestDto): Promise<void> {
    await this.registerUser.execute(body);
  }
}
