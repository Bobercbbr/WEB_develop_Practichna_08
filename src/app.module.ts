import 'dotenv/config';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BrandsModule } from './brands/brands.module.js';
import { FeaturesModule } from './features/features.module.js';
import { GadgetsModule } from './gadgets/gadgets.module.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 5434),
      username: process.env.DB_USER ?? 'nest_user',
      password: process.env.DB_PASSWORD ?? 'nest_password',
      database: process.env.DB_NAME ?? 'store_db_lab8',
      autoLoadEntities: true,
      synchronize: false,
    }),
    BrandsModule,
    FeaturesModule,
    GadgetsModule,
  ],
})
export class AppModule {}
