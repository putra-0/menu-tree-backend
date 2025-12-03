import { DataSource, DataSourceOptions } from 'typeorm';
import { Menu } from '../menus/entities/menu.entity';
import * as dotenv from 'dotenv';
dotenv.config();

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || 'postgres',
  database: process.env.DB_NAME || 'menus',
  entities: [Menu],
  synchronize: true,
  logging: true,
};

export const AppDataSource = new DataSource(dataSourceOptions);
