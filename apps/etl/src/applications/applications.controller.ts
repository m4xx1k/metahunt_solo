import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
  ApiTags,
} from "@nestjs/swagger";

import type { JwtUser } from "../platform/auth/auth.types";
import { CurrentUser } from "../platform/auth/decorators/current-user.decorator";
import { JwtAuthGuard } from "../platform/auth/jwt-auth.guard";
import {
  ApiErrorResponseDto,
  OK_RESPONSE_EXAMPLE,
  OkResponseDto,
} from "../platform/swagger/api-error.dto";
import { jsonDto, jsonDtoArray } from "../platform/swagger/response-content";

import type {
  ApplicationDetail,
  ApplicationEventView,
  ApplicationView,
  InterviewRoundView,
} from "./applications.contract";
import {
  APPLICATION_DETAIL_EXAMPLE,
  APPLICATION_EVENT_EXAMPLE,
  APPLICATION_EXAMPLE,
  ApplicationDetailResponseDto,
  ApplicationEventResponseDto,
  ApplicationResponseDto,
  ChangeStatusDto,
  CreateApplicationDto,
  CreateEventDto,
  CreateRoundDto,
  INTERVIEW_ROUND_EXAMPLE,
  InterviewRoundResponseDto,
  ListApplicationsQueryDto,
  UpdateApplicationDto,
  UpdateRoundDto,
} from "./applications.dto";
import { ApplicationsService } from "./applications.service";

// The logged-in user's interview/application tracker. Guarded as a whole — no
// public route. Ownership is enforced in the service (every query userId-scoped;
// nested rounds/events verify the parent first). Modeled on account/me.controller.
@ApiTags("applications")
@ApiBearerAuth()
@ApiExtraModels(
  ApplicationResponseDto,
  ApplicationDetailResponseDto,
  InterviewRoundResponseDto,
  ApplicationEventResponseDto,
  OkResponseDto,
)
@ApiUnauthorizedResponse({
  description: "Missing or invalid Bearer token.",
  type: ApiErrorResponseDto,
})
@ApiBadRequestResponse({
  description: "Invalid path, query, or body parameter.",
  type: ApiErrorResponseDto,
})
@Controller("applications")
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class ApplicationsController {
  constructor(private readonly apps: ApplicationsService) {}

  @ApiOperation({ summary: "List the current user's tracked applications" })
  @ApiOkResponse({
    description: "Applications ordered by latest update first.",
    content: jsonDtoArray(ApplicationResponseDto, [APPLICATION_EXAMPLE]),
  })
  @Get()
  list(
    @CurrentUser() user: JwtUser,
    @Query() query: ListApplicationsQueryDto,
  ): Promise<ApplicationView[]> {
    return this.apps.list(user.userId, query.status);
  }

  @ApiOperation({ summary: "Create an application in the current user's tracker" })
  @ApiCreatedResponse({
    description: "Created application snapshot.",
    content: jsonDto(ApplicationResponseDto, APPLICATION_EXAMPLE),
  })
  @Post()
  create(
    @CurrentUser() user: JwtUser,
    @Body() dto: CreateApplicationDto,
  ): Promise<ApplicationView> {
    return this.apps.create(user.userId, dto);
  }

  @ApiOperation({ summary: "Get one tracked application with rounds and timeline" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOkResponse({
    description: "Application detail.",
    content: jsonDto(ApplicationDetailResponseDto, APPLICATION_DETAIL_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Get(":id")
  detail(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ApplicationDetail> {
    return this.apps.getDetail(user.userId, id);
  }

  @ApiOperation({ summary: "Update editable application fields" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOkResponse({
    description: "Updated application snapshot.",
    content: jsonDto(ApplicationResponseDto, APPLICATION_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Patch(":id")
  update(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateApplicationDto,
  ): Promise<ApplicationView> {
    return this.apps.update(user.userId, id, dto);
  }

  @ApiOperation({ summary: "Delete one tracked application" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOkResponse({
    description: "Application deleted.",
    content: jsonDto(OkResponseDto, OK_RESPONSE_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Delete(":id")
  async remove(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ ok: true }> {
    if (!(await this.apps.remove(user.userId, id))) throw new NotFoundException();
    return { ok: true };
  }

  // Move status + write the STATUS_CHANGE timeline event in one call.
  @ApiOperation({ summary: "Change application status and append a timeline event" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOkResponse({
    description: "Updated application snapshot.",
    content: jsonDto(ApplicationResponseDto, APPLICATION_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Post(":id/status")
  changeStatus(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ): Promise<ApplicationView> {
    return this.apps.changeStatus(user.userId, id, dto);
  }

  @ApiOperation({ summary: "List interview rounds for one application" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOkResponse({
    description: "Interview rounds ordered by sequence.",
    content: jsonDtoArray(InterviewRoundResponseDto, [INTERVIEW_ROUND_EXAMPLE]),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Get(":id/rounds")
  listRounds(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<InterviewRoundView[]> {
    return this.apps.listRounds(user.userId, id);
  }

  @ApiOperation({ summary: "Add an interview round and append a timeline event" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiCreatedResponse({
    description: "Created interview round.",
    content: jsonDto(InterviewRoundResponseDto, INTERVIEW_ROUND_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Post(":id/rounds")
  addRound(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateRoundDto,
  ): Promise<InterviewRoundView> {
    return this.apps.addRound(user.userId, id, dto);
  }

  @ApiOperation({ summary: "Update an interview round" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiParam({ name: "roundId", format: "uuid" })
  @ApiOkResponse({
    description: "Updated interview round.",
    content: jsonDto(InterviewRoundResponseDto, INTERVIEW_ROUND_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Application or round does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Patch(":id/rounds/:roundId")
  updateRound(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("roundId", ParseUUIDPipe) roundId: string,
    @Body() dto: UpdateRoundDto,
  ): Promise<InterviewRoundView> {
    return this.apps.updateRound(user.userId, id, roundId, dto);
  }

  @ApiOperation({ summary: "List timeline events for one application" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOkResponse({
    description: "Timeline events ordered by occurrence time.",
    content: jsonDtoArray(ApplicationEventResponseDto, [APPLICATION_EVENT_EXAMPLE]),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Get(":id/events")
  listEvents(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ApplicationEventView[]> {
    return this.apps.listEvents(user.userId, id);
  }

  @ApiOperation({ summary: "Append a manual timeline event" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiCreatedResponse({
    description: "Created timeline event.",
    content: jsonDto(ApplicationEventResponseDto, APPLICATION_EVENT_EXAMPLE),
  })
  @ApiNotFoundResponse({
    description: "Application does not exist or belongs to another user.",
    type: ApiErrorResponseDto,
  })
  @Post(":id/events")
  addEvent(
    @CurrentUser() user: JwtUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateEventDto,
  ): Promise<ApplicationEventView> {
    return this.apps.addEvent(user.userId, id, dto);
  }
}
