import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiBody,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { ApiErrorResponseDto, OK_RESPONSE_EXAMPLE, OkResponseDto } from "../swagger/api-error.dto";
import { jsonDto } from "../swagger/response-content";

import type { AuthUser, TelegramLoginRequest, TelegramLoginResponse } from "./auth.contract";
import {
  AUTH_USER_EXAMPLE,
  AuthUserDto,
  TELEGRAM_LOGIN_RESPONSE_EXAMPLE,
  TelegramLoginRequestDto,
  TelegramLoginResponseDto,
} from "./auth.dto";
import { AuthService } from "./auth.service";
import type { JwtUser } from "./auth.types";
import { CurrentUser } from "./decorators/current-user.decorator";
import { JwtAuthGuard } from "./jwt-auth.guard";

@ApiTags("auth")
@ApiExtraModels(AuthUserDto, TelegramLoginResponseDto, OkResponseDto)
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @ApiOperation({
    summary: "Login with Telegram and receive a Metahunt Bearer token",
    description:
      "The backend verifies the Telegram widget hash, upserts the user, claims optional anonymous CVs, and returns a Metahunt session JWT.",
  })
  @ApiBody({ type: TelegramLoginRequestDto })
  @ApiOkResponse({
    description: "Session Bearer token and public user profile.",
    content: jsonDto(TelegramLoginResponseDto, TELEGRAM_LOGIN_RESPONSE_EXAMPLE),
  })
  @ApiBadRequestResponse({
    description: "Missing or malformed Telegram payload.",
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: "Telegram verification failed.",
    type: ApiErrorResponseDto,
  })
  @Post("telegram")
  async telegram(@Body() body: Partial<TelegramLoginRequest>): Promise<TelegramLoginResponse> {
    const tg = body?.telegram;
    if (
      !tg ||
      typeof tg !== "object" ||
      typeof tg.id === "undefined" ||
      typeof tg.hash !== "string"
    ) {
      throw new BadRequestException("telegram payload is required");
    }
    const candidateIds = Array.isArray(body.candidateIds)
      ? body.candidateIds.filter((v): v is string => typeof v === "string")
      : [];
    return this.auth.loginTelegram(tg, candidateIds);
  }

  @ApiOperation({ summary: "Resolve the current Bearer token" })
  @ApiBearerAuth()
  @ApiOkResponse({
    description: "Public profile for the authenticated user.",
    content: jsonDto(AuthUserDto, AUTH_USER_EXAMPLE),
  })
  @ApiUnauthorizedResponse({
    description: "Missing, invalid, or stale Bearer token.",
    type: ApiErrorResponseDto,
  })
  @Get("me")
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: JwtUser): Promise<AuthUser> {
    const me = await this.auth.getMe(user.userId);
    if (!me) throw new UnauthorizedException("user not found");
    return me;
  }

  // Bearer tokens are stateless — logout is a client-side token drop. This ack
  // gives the client one endpoint to call (and a seam for future revocation).
  @ApiOperation({ summary: "Acknowledge client-side logout" })
  @ApiOkResponse({
    description: "Logout acknowledged.",
    content: jsonDto(OkResponseDto, OK_RESPONSE_EXAMPLE),
  })
  @Post("logout")
  logout(): { ok: true } {
    return { ok: true };
  }
}
