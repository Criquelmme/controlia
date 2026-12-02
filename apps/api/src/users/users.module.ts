import { Module } from '@nestjs/common';
import { EmailAvailabilityController } from './email-availability.controller';
import { EmailAvailabilityService } from './email-availability.service';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController, EmailAvailabilityController],
  providers: [EmailAvailabilityService],
})
export class UsersModule {}
