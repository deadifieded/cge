import { Value, arr, obj, prim, map } from "../../../../src";

export const ComplicatedType: Value = obj({
  name: prim("string"),
  arrayOfItems: arr(obj({ design: prim("string") })),
});
