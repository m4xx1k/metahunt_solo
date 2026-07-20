import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { ExtractionCostService } from "./extraction-cost.service";

@Controller("extraction-cost")
@ApiTags("operator costs")
export class ExtractionCostController {
  constructor(private readonly service: ExtractionCostService) {}

  @Get("summary")
  @ApiOperation({ summary: "Get LLM extraction cost summary" })
  @ApiOkResponse({ description: "Aggregate token usage and cost by period/provider." })
  summary() {
    return this.service.summary();
  }
}
