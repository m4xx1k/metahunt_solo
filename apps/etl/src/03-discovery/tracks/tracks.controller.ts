import { Controller, Get, Param } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { TracksService } from "./tracks.service";

@Controller("tracks")
@ApiTags("tracks")
export class TracksController {
  constructor(private readonly tracks: TracksService) {}

  @Get()
  @ApiOperation({ summary: "Get the curated track tree" })
  @ApiOkResponse({ description: "Nested track groups for the browsing UI." })
  tree() {
    return this.tracks.getTracks();
  }

  @Get(":slug/preset")
  @ApiOperation({ summary: "Get feed filter preset for one track" })
  @ApiOkResponse({ description: "Filter preset that can be applied to /feed." })
  preset(@Param("slug") slug: string) {
    return this.tracks.getTrackPreset(slug);
  }

  @Get(":slug/skills")
  @ApiOperation({ summary: "Get contextual skills for one track" })
  @ApiOkResponse({ description: "Skills common in vacancies matched by the track." })
  contextualSkills(@Param("slug") slug: string) {
    return this.tracks.getContextualSkills(slug);
  }
}
