import type { Primitive } from "./Value";

export const pythonPrimitiveMap: { [key in Primitive]: string } = {
  string: "str",
  number: "float",
  boolean: "bool",
  null: "None",
};
