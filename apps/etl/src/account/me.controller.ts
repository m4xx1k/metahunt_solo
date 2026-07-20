import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBody,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import type { JwtUser } from "../platform/auth/auth.types";
import { CurrentUser } from "../platform/auth/decorators/current-user.decorator";
import { JwtAuthGuard } from "../platform/auth/jwt-auth.guard";
import {
  ApiErrorResponseDto,
  OK_RESPONSE_EXAMPLE,
  OkResponseDto,
} from "../platform/swagger/api-error.dto";
import { jsonDto, jsonExample } from "../platform/swagger/response-content";

import type { MeCv, MeSubscription } from "./me.contract";
import { MeService } from "./me.service";

const ME_CV_EXAMPLE: MeCv = {
  id: "7ba8abcb-cad9-4962-bd9e-7cc1d8e210cf",
  candidateId: "6ffa04d7-7404-4fee-8928-299c2b73061e",
  label: "Backend CV",
  isActive: true,
  role: "Backend Engineer",
  seniority: "SENIOR",
  experienceYears: 5,
  createdAt: "2026-07-17T20:52:29.612Z",
};

const ME_SUBSCRIPTION_EXAMPLE: MeSubscription = {
  id: "167c5c1d-cc8d-4d4e-a176-934a025d9325",
  label: "Backend Engineer / Remote",
  isActive: true,
  isCv: false,
  createdAt: "2026-07-17T20:52:29.612Z",
};

// The logged-in user's own CVs + subscriptions. Guarded as a whole — no public
// route here. Ownership is enforced in the service (every query is userId-scoped).
@Controller("me")
@UseGuards(JwtAuthGuard)
@ApiTags("account")
@ApiBearerAuth()
@ApiExtraModels(OkResponseDto)
@ApiUnauthorizedResponse({
  description: "Missing or invalid Bearer token.",
  type: ApiErrorResponseDto,
})
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get("cv")
  @ApiOperation({ summary: "List CVs claimed by the current account" })
  @ApiOkResponse({
    description: "Account-owned CV links.",
    content: jsonExample([ME_CV_EXAMPLE]),
  })
  listCvs(@CurrentUser() user: JwtUser): Promise<MeCv[]> {
    return this.me.listCvs(user.userId);
  }

  // Claim an anonymously-uploaded CV for the logged-in user so it persists to
  // the account (cross-device), not just this browser's localStorage.
  @Post("cv")
  @ApiOperation({ summary: "Claim an anonymously uploaded CV into the current account" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["candidateId"],
      properties: {
        candidateId: {
          type: "string",
          format: "uuid",
          example: ME_CV_EXAMPLE.candidateId,
        },
      },
    },
  })
  @ApiOkResponse({
    description: "CV claimed.",
    content: jsonDto(OkResponseDto, OK_RESPONSE_EXAMPLE),
  })
  @ApiBadRequestResponse({ description: "candidateId must be a UUID.", type: ApiErrorResponseDto })
  async claimCv(
    @CurrentUser() user: JwtUser,
    @Body("candidateId", ParseUUIDPipe) candidateId: string,
  ): Promise<{ ok: true }> {
    await this.me.linkCv(user.userId, candidateId);
    return { ok: true };
  }

  @Delete("cv/:id")
  @ApiOperation({ summary: "Delete one account CV link" })
  @ApiOkResponse({
    description: "CV link deleted.",
    content: jsonDto(OkResponseDto, OK_RESPONSE_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "CV link was not found for this account.",
    type: ApiErrorResponseDto,
  })
  async deleteCv(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ ok: true }> {
    if (!(await this.me.deleteCv(user.userId, id))) throw new NotFoundException();
    return { ok: true };
  }

  @Get("subscriptions")
  @ApiOperation({ summary: "List Telegram subscriptions for the current account" })
  @ApiOkResponse({
    description: "Account subscriptions.",
    content: jsonExample([ME_SUBSCRIPTION_EXAMPLE]),
  })
  listSubscriptions(@CurrentUser() user: JwtUser): Promise<MeSubscription[]> {
    return this.me.listSubscriptions(user.userId);
  }

  @Patch("subscriptions/:id")
  @ApiOperation({ summary: "Enable or disable one Telegram subscription" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["isActive"],
      properties: {
        isActive: { type: "boolean", example: true },
      },
    },
  })
  @ApiOkResponse({
    description: "Subscription updated.",
    content: jsonDto(OkResponseDto, OK_RESPONSE_EXAMPLE),
  })
  @ApiBadRequestResponse({ description: "isActive must be a boolean.", type: ApiErrorResponseDto })
  @ApiNotFoundResponse({
    description: "Subscription was not found for this account.",
    type: ApiErrorResponseDto,
  })
  async patchSubscription(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: { isActive?: unknown },
  ): Promise<{ ok: true }> {
    if (typeof body?.isActive !== "boolean") {
      throw new BadRequestException("isActive must be a boolean");
    }
    if (!(await this.me.setSubscriptionActive(user.userId, id, body.isActive))) {
      throw new NotFoundException();
    }
    return { ok: true };
  }

  @Delete("subscriptions/:id")
  @ApiOperation({ summary: "Delete one Telegram subscription" })
  @ApiOkResponse({
    description: "Subscription deleted.",
    content: jsonDto(OkResponseDto, OK_RESPONSE_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Subscription was not found for this account.",
    type: ApiErrorResponseDto,
  })
  async deleteSubscription(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ ok: true }> {
    if (!(await this.me.deleteSubscription(user.userId, id))) {
      throw new NotFoundException();
    }
    return { ok: true };
  }
}
