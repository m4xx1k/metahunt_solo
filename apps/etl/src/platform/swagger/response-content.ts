import type { Type } from "@nestjs/common";
import { getSchemaPath } from "@nestjs/swagger";

type SwaggerModel = string | Type<unknown>;

export function jsonDto(model: SwaggerModel, example: unknown) {
  return {
    "application/json": {
      schema: {
        allOf: [{ $ref: getSchemaPath(model) }],
        example,
      },
    },
  };
}

export function jsonDtoArray(model: SwaggerModel, example: unknown[]) {
  return {
    "application/json": {
      schema: {
        type: "array",
        items: { $ref: getSchemaPath(model) },
        example,
      },
    },
  };
}

export function jsonExample(example: unknown) {
  return {
    "application/json": {
      schema: { example },
    },
  };
}
