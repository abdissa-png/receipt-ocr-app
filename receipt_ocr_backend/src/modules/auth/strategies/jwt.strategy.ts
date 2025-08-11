import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { JwtPayload } from '../interfaces/auth.interface';
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: any) => {
          const readAuth = (value?: string) => {
            if (!value || typeof value !== 'string') return null;
            const match = value.match(/^Bearer\s+(.+)$/i);
            return match ? match[1] : value;
          };
          // HTTP headers
          const headerAuth = req?.headers?.authorization || req?.headers?.Authorization;
          if (typeof headerAuth === 'string') return readAuth(headerAuth);

          // GraphQL WS (graphql-ws) connection params
          const connAuth = req?.connectionParams?.authorization || req?.connectionParams?.Authorization;
          if (typeof connAuth === 'string') return readAuth(connAuth);

          // graphql-ws connectionParams.headers.authorization
          const connHeadersAuth = req?.connectionParams?.headers?.authorization || req?.connectionParams?.headers?.Authorization;
          if (typeof connHeadersAuth === 'string') return readAuth(connHeadersAuth);

          // When context maps headers = connectionParams, token might be under headers.headers.authorization
          const nestedHeadersAuth = req?.headers?.headers?.authorization || req?.headers?.headers?.Authorization;
          if (typeof nestedHeadersAuth === 'string') return readAuth(nestedHeadersAuth);

          // graphql-ws extra.request headers
          const extraAuth = req?.extra?.request?.headers?.authorization || req?.extra?.request?.headers?.Authorization;
          if (typeof extraAuth === 'string') return readAuth(extraAuth);

          return null;
        },
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_SECRET') || 'fallback-secret-key',
    });
  }

  async validate(payload: JwtPayload) {
    try {
      const user = await this.authService.validateUser(payload);
      return user;
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }
}

