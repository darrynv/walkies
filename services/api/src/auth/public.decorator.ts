import { SetMetadata } from "@nestjs/common";

export const publicRouteMetadataKey = "walkies:public-route";

export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(publicRouteMetadataKey, true);