import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { MarketService } from "./market.service";

@Controller("market")
@ApiTags("market")
export class MarketController {
  constructor(private readonly market: MarketService) {}

  @Get("aggregates")
  @ApiOperation({ summary: "Get public market aggregate counts" })
  @ApiOkResponse({
    description:
      "Total eligible vacancies, last sync, seniority/work-format distributions, and source counts.",
  })
  aggregates() {
    return this.market.getAggregates();
  }
}
