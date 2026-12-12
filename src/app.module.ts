import { Module } from '@nestjs/common';
import { OAuthModule } from './web/modules/oauth/oauth.module.js';
import { UserModule } from './web/modules/user/user.module.js';

@Module({
  imports: [OAuthModule, UserModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
