import { Module } from '@nestjs/common';
import { MenusService } from './menus.service';
import { MenuController } from './menus.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Menu } from './entities/menu.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Menu])],
  controllers: [MenuController],
  providers: [MenusService],
})
export class MenusModule {}
