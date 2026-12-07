import { Module } from '@nestjs/common';
import { OAuthModule } from './web/modules/oauth/oauth.module.js';

@Module({
  imports: [OAuthModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
