import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import {
  parseBool,
  parseEnum,
  parseIso,
  parseLimit,
  parseOffset,
  parseRequiredUuid,
  parseUuid,
} from "../../platform/shared/query-parsing";
import { ApiErrorResponseDto } from "../../platform/swagger/api-error.dto";

import { MonitoringService } from "./monitoring.service";

const INGEST_STATUSES = ["running", "completed", "failed"] as const;
const STATS_PERIODS = ["24h", "week", "all"] as const;

@Controller("monitoring")
@ApiTags("monitoring")
@ApiBadRequestResponse({
  description: "Invalid query or path parameter.",
  type: ApiErrorResponseDto,
})
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Get("stats")
  @ApiOperation({ summary: "Get ingestion/processing stats" })
  @ApiOkResponse({ description: "Monitoring summary for period 24h, week, or all." })
  stats(@Query("period") rawPeriod?: string) {
    const period = parseEnum("period", rawPeriod, STATS_PERIODS) ?? "24h";
    return this.monitoring.stats(period);
  }

  @Get("sources")
  @ApiOperation({ summary: "List monitored RSS sources" })
  @ApiOkResponse({ description: "Configured sources and their current monitoring state." })
  sources() {
    return this.monitoring.listSources();
  }

  @Get("ingests")
  @ApiOperation({ summary: "List RSS ingest runs" })
  @ApiOkResponse({ description: "Paged ingest runs with optional source/status/date filters." })
  listIngests(
    @Query("sourceId") sourceId?: string,
    @Query("status") status?: string,
    @Query("since") since?: string,
    @Query("until") until?: string,
    @Query("limit") rawLimit?: string,
    @Query("offset") rawOffset?: string,
  ) {
    return this.monitoring.listIngests({
      sourceId: parseUuid("sourceId", sourceId),
      status: parseEnum("status", status, INGEST_STATUSES),
      since: parseIso("since", since),
      until: parseIso("until", until),
      limit: parseLimit(rawLimit),
      offset: parseOffset(rawOffset),
    });
  }

  @Get("ingests/:id")
  @ApiOperation({ summary: "Get one RSS ingest run" })
  @ApiOkResponse({ description: "Ingest details." })
  getIngest(@Param("id") id: string) {
    return this.monitoring.getIngest(parseRequiredUuid("id", id));
  }

  @Get("records")
  @ApiOperation({ summary: "List RSS records" })
  @ApiOkResponse({ description: "Paged raw RSS records with extraction/search filters." })
  listRecords(
    @Query("ingestId") ingestId?: string,
    @Query("sourceId") sourceId?: string,
    @Query("extracted") extracted?: string,
    @Query("q") q?: string,
    @Query("limit") rawLimit?: string,
    @Query("offset") rawOffset?: string,
  ) {
    const trimmed = q?.trim();
    return this.monitoring.listRecords({
      ingestId: parseUuid("ingestId", ingestId),
      sourceId: parseUuid("sourceId", sourceId),
      extracted: parseBool("extracted", extracted),
      q: trimmed && trimmed.length > 0 ? trimmed : undefined,
      limit: parseLimit(rawLimit),
      offset: parseOffset(rawOffset),
    });
  }

  @Get("records/:id")
  @ApiOperation({ summary: "Get one RSS record" })
  @ApiOkResponse({ description: "Raw record plus extraction details." })
  getRecord(@Param("id") id: string) {
    return this.monitoring.getRecord(parseRequiredUuid("id", id));
  }
}
