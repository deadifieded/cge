import { Value, Resource } from "codegen-engine";
import { type Environment } from "../../config";

export const ValueResource = new Resource<Value, null, Environment>(
  "ValueResource",
  () => {},
);
