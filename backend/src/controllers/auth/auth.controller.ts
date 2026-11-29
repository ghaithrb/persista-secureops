import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthService } from '../../services/auth/auth.service';
import { BootstrapDto, CreateUserDto, LoginDto } from '../../validators/auth.validator';
import { Public, Roles } from '../../middleware/auth/auth.decorators';
import { REFRESH_COOKIE } from '../../middleware/auth/auth.constants';
import type { AuthenticatedUser } from '../../models/authentication.model';
import { dataView, messageView } from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

type AuthRequest = Request & { user: AuthenticatedUser };

function refreshCookieOptions(maxAge: number): string {
  const secure = process.env.NODE_ENV === 'production';
  return [
    `${REFRESH_COOKIE}=`,
    'Path=/api/v1/auth',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

@ApiTags('Authentication')
@Controller(API_ROUTES.auth.controller)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post(API_ROUTES.auth.bootstrap)
  @ApiOperation({ summary: 'Create the first administrator, once' })
  async bootstrap(@Body() body: BootstrapDto) {
    const user = await this.auth.bootstrapAdmin(body.username, body.password);
    return dataView(user);
  }

  @Public()
  @Post(API_ROUTES.auth.login)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(body.username, body.password);
    response.setHeader(
      'Set-Cookie',
      `${refreshCookieOptions(Number(process.env.JWT_REFRESH_TTL_SECONDS || 2592000)).replace(`${REFRESH_COOKIE}=`, `${REFRESH_COOKIE}=${encodeURIComponent(result.refreshToken)}`)}`,
    );
    return dataView({ user: result.user, accessToken: result.accessToken });
  }

  @Public()
  @Post(API_ROUTES.auth.refresh)
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const refreshToken = this.readRefreshCookie(request);
    const result = await this.auth.refresh(refreshToken);
    response.setHeader(
      'Set-Cookie',
      refreshCookieOptions(Number(process.env.JWT_REFRESH_TTL_SECONDS || 2592000))
        .replace(`${REFRESH_COOKIE}=`, `${REFRESH_COOKIE}=${encodeURIComponent(result.refreshToken)}`),
    );
    return dataView({ user: result.user, accessToken: result.accessToken });
  }

  @Public()
  @Post(API_ROUTES.auth.logout)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(this.readRefreshCookie(request));
    response.setHeader('Set-Cookie', refreshCookieOptions(0));
    return messageView('Signed out');
  }

  @Get(API_ROUTES.auth.me)
  @ApiBearerAuth()
  me(@Req() request: AuthRequest) {
    return dataView(request.user);
  }

  @Post(API_ROUTES.auth.users)
  @Roles('ADMIN')
  @ApiBearerAuth()
  async createUser(@Body() body: CreateUserDto) {
    const user = await this.auth.createUser(body.username, body.password, body.role);
    return dataView(user);
  }

  private readRefreshCookie(request: Request): string {
    const cookieHeader = request.headers.cookie || '';
    const value = cookieHeader.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${REFRESH_COOKIE}=`))
      ?.slice(REFRESH_COOKIE.length + 1);
    if (!value) return '';
    try {
      return decodeURIComponent(value);
    } catch {
      throw new UnauthorizedException('Malformed refresh cookie');
    }
  }
}
