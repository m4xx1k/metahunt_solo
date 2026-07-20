import { ApiProperty } from "@nestjs/swagger";

export const API_ERROR_EXAMPLE = {
  statusCode: 400,
  message: ["status must be one of the following values: saved, applied, screening"],
  error: "Bad Request",
};

export const OK_RESPONSE_EXAMPLE = { ok: true };

export class ApiErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [{ type: "string" }, { type: "array", items: { type: "string" } }],
    example: ["status must be one of the following values: saved, applied, screening"],
  })
  message!: string | string[];

  @ApiProperty({ example: "Bad Request" })
  error!: string;
}

export class OkResponseDto {
  @ApiProperty({ example: true })
  ok!: true;
}
