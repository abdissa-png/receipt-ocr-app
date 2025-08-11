import { Resolver, Mutation, Args, Context } from '@nestjs/graphql';
import { AuthService } from './auth.service';
import { RegisterInput, LoginInput, AuthResponse } from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Mutation(() => AuthResponse)
  async register(
    @Args('input') input: RegisterInput,
  ): Promise<AuthResponse> {
    const { user, tokens } = await this.authService.register(
      input.email,
      input.password,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        lastLoginAt: user.lastLoginAt,
      },
      tokens,
    };
  }

  @Mutation(() => AuthResponse)
  async login(
    @Args('input') input: LoginInput,
  ): Promise<AuthResponse> {
    const { user, tokens } = await this.authService.login(
      input.email,
      input.password,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        lastLoginAt: user.lastLoginAt,
      },
      tokens,
    };
  }
}

