import { BadRequestException, Controller, HttpCode, Post, Query } from "@nestjs/common";
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { AdminOnly } from "../../platform/auth/decorators/admin-only.decorator";
import { ApiErrorResponseDto } from "../../platform/swagger/api-error.dto";
import { jsonExample } from "../../platform/swagger/response-content";

import { RssBackfillService } from "./rss-backfill.service";
import { RssIngestService } from "./rss-ingest.service";

const EXTRACT_MISSING_DEFAULT = 100;
const EXTRACT_MISSING_MAX = 500;
const RSS_TRIGGER_EXAMPLE = { triggered: "all" };
const RSS_EXTRACT_MISSING_EXAMPLE = { attempted: 100, succeeded: 98, failed: 2 };

@Controller("rss")
@ApiTags("operator rss")
@ApiBadRequestResponse({ description: "Invalid query parameter.", type: ApiErrorResponseDto })
export class RssController {
  constructor(
    private readonly ingest: RssIngestService,
    private readonly backfill: RssBackfillService,
  ) {}

  @Post()
  @HttpCode(202)
  @ApiOperation({ summary: "Trigger RSS ingest for all configured sources" })
  @ApiAcceptedResponse({
    description: "Ingest was accepted and runs in the background.",
    content: jsonExample(RSS_TRIGGER_EXAMPLE),
  })
  triggerAll(): { triggered: "all" } {
    void this.ingest.ingestAll();
    return { triggered: "all" };
  }

  /**
   * One-shot backfill for records stuck with `extracted_at IS NULL`
   * (typically because a prior workflow failed *after* parse but *before*
   * extraction wrote them). Synchronous on purpose so the response carries
   * counts; bound the work via `?limit=` to avoid HTTP timeouts.
   */
  @Post("extract-missing")
  @AdminOnly()
  @ApiOperation({ summary: "Backfill extraction for records missing extracted data" })
  @ApiBearerAuth()
  @ApiOkResponse({
    description: "Backfill counts.",
    content: jsonExample(RSS_EXTRACT_MISSING_EXAMPLE),
  })
  @ApiUnauthorizedResponse({
    description: "Missing or invalid Bearer token.",
    type: ApiErrorResponseDto,
  })
  async extractMissing(
    @Query("limit") rawLimit?: string,
  ): Promise<{ attempted: number; succeeded: number; failed: number }> {
    const limit = parseLimit(rawLimit);
    return this.backfill.extractMissing(limit);
  }
}

function parseLimit(raw: string | undefined): number {
  if (raw === undefined) return EXTRACT_MISSING_DEFAULT;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > EXTRACT_MISSING_MAX) {
    throw new BadRequestException(
      `limit must be an integer in 1..${EXTRACT_MISSING_MAX}, got "${raw}"`,
    );
  }
  return n;
}
