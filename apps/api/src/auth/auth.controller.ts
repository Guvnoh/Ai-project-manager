import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_PATH,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  readCookie,
} from './auth.cookies';
import { AuthUser } from './auth.types';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

function durationMs(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const match = /^(\d+)\s*([smhd])?$/.exec(value.trim());
  if (!match) return fallback;
  const amount = Number(match[1]);
  switch (match[2]) {
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 's':
    default:
      return amount * 1000;
  }
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, ...tokens } = await this.auth.register(dto);
    this.setAuthCookies(res, tokens);
    return { user };
  }

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, ...tokens } = await this.auth.login(dto);
    this.setAuthCookies(res, tokens);
    return { user };
  }

  @Post('refresh')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = dto.refreshToken ?? readCookie(req, REFRESH_COOKIE);
    if (!token) throw new UnauthorizedException('Refresh token required');
    const tokens = await this.auth.refresh(token);
    this.setAuthCookies(res, tokens);
    return { success: true };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    const base = this.cookieBase();
    res.clearCookie(ACCESS_COOKIE, { ...base, path: ACCESS_COOKIE_PATH });
    res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_COOKIE_PATH });
    return { success: true };
  }

  @Get('session')
  @UseGuards(OptionalJwtAuthGuard)
  session(@CurrentUser() user: AuthUser | null, @Req() req: Request) {
    return {
      user: user ?? null,
      hasRefresh: Boolean(readCookie(req, REFRESH_COOKIE)),
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  private setAuthCookies(
    res: Response,
    tokens: { accessToken: string; refreshToken: string },
  ) {
    const base = this.cookieBase();
    res.cookie(ACCESS_COOKIE, tokens.accessToken, {
      ...base,
      path: ACCESS_COOKIE_PATH,
      maxAge: durationMs(
        this.config.get<string>('JWT_ACCESS_TTL'),
        15 * 60 * 1000,
      ),
    });
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...base,
      path: REFRESH_COOKIE_PATH,
      maxAge: durationMs(
        this.config.get<string>('JWT_REFRESH_TTL'),
        7 * 24 * 60 * 60 * 1000,
      ),
    });
  }

  private cookieBase(): CookieOptions {
    const configured = this.config.get<string>('COOKIE_SAME_SITE')?.toLowerCase();
    const sameSite: CookieOptions['sameSite'] =
      configured === 'none' || configured === 'strict' || configured === 'lax'
        ? configured
        : 'lax';
    return {
      httpOnly: true,
      sameSite,
      secure:
        sameSite === 'none' ||
        this.config.get<string>('NODE_ENV') === 'production',
    };
  }
}
