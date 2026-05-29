import { Module } from '@nestjs/common';
import { UsersService } from 'src/application/users/users.service';
import { UsersController } from 'src/infrastructure/http/users/users.controller';

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
