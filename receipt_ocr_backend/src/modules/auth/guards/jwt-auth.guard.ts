import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GqlExecutionContext } from '@nestjs/graphql';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  getRequest(context: ExecutionContext) {
    const ctx = GqlExecutionContext.create(context);
    return ctx.getContext().req;
  }

//   // Disable sessions so passport doesn't expect req.logIn on WS fabricated requests
//   getAuthenticateOptions(context: ExecutionContext) {
//     return { session: false } as any;
//   }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Delegate to Passport JWT strategy (reads Bearer token from Authorization header)
    const result = await super.canActivate(context);
    return result as boolean;
  }

  handleRequest(err: any, user: any, info: any) {
    if (err || !user) {
      throw err || new UnauthorizedException('Authentication required');
    }
    return user;
  }
}

