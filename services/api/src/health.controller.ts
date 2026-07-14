import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "./auth/public.decorator.js";

class HealthResponse {
  status!: "ok";
  service!: "walkies-api";
}

@ApiTags("system")
@Controller("v1/health")
export class HealthController {
  @Get()
  @Public()
  @ApiOperation({ summary: "Check API process health" })
  @ApiOkResponse({ type: HealthResponse })
  getHealth(): HealthResponse {
    return { status: "ok", service: "walkies-api" };
  }
}