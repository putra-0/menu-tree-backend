import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { MenusModule } from './menus/menus.module';

@Module({
  imports: [DatabaseModule, MenusModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
