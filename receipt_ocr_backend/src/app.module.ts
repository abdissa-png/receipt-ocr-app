import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { BullModule } from '@nestjs/bullmq';
import { join } from 'path';

// Modules
import { PrismaModule } from './modules/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { ReceiptModule } from './modules/receipt/receipt.module';
import { QueueModule } from './modules/queue/queue.module';
import { SharedModule } from './shared/shared.module';
import { ServeStaticModule } from '@nestjs/serve-static';

@Module({
  imports: [

    // Add this to your imports array
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads',
    }),

    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // GraphQL
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      playground: process.env.NODE_ENV !== 'production',
      introspection: true,
      subscriptions: {
        'graphql-ws': {
          path: '/graphql',
          onConnect: (ctx: Record<string, any>) => {
            // Expose connection params as headers in connection.context
            return { req: { headers: ctx.connectionParams || {} } };
          }
        },
        'subscriptions-transport-ws': {
          path: '/graphql',
        
          onConnect: (connectionParams: Record<string, any>) => {
            // Expose connection params as headers in connection.context
            return { req: { headers: connectionParams || {} } };
          },
        },
      },
      context: (ctx: any) => {
        const { req, res, connectionParams, extra, connection } = ctx;
        // New protocol (graphql-ws)
        if (connectionParams) {
          return { req: { headers: connectionParams || {}, connectionParams, extra }, res };
        }
        // Legacy protocol (subscriptions-transport-ws)
        if (connection) {
          const connCtx = connection.context || {};
          // If headers were set in onConnect, use them, else use whole context
          const headers = connCtx.headers ?? connCtx;
          return { req: { headers: headers || {}, connectionParams: connCtx, connection, extra }, res };
        }
        // HTTP
        return { req: req ?? { headers: {} }, res };
      },
    }),

    // Bull Queue (Redis)
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
      connection: {
        host: configService.get<string>('REDIS_HOST', 'localhost'),
        port: configService.get<number>('REDIS_PORT', 6379),
        password: configService.get<string>('REDIS_PASSWORD'),
        db: configService.get<number>('REDIS_DB', 0),
      },
      }),
    }),

    // Feature modules
    PrismaModule,
    SharedModule,
    AuthModule,
    UserModule,
    ReceiptModule,
    QueueModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}

