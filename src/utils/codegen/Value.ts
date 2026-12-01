export type Primitive =
  | "string"
  | "number"
  | "boolean"
  | "null"

export type Nullable = "null"
export type NullableOrUndefineable = "null" | "undefined" | "null | undefined"

export type MemberValue = _Value<NullableOrUndefineable>;
export type Value = _Value<Nullable>;
export type MapValue<OR extends NullableOrUndefineable> = {__type__: "map", from: "string", to: Value, or?: OR}
export type ArrayValue<OR extends NullableOrUndefineable> = {__type__: "arr", elements: _Value<Nullable>, or?: OR}
export type PrimValue<OR extends NullableOrUndefineable> = {__type__: "prim", value: Primitive, or?: OR}

export type NonObjectValue<OR extends NullableOrUndefineable> = PrimValue<OR> | ArrayValue<OR> | MapValue<OR>;

export type ObjectStructure = {__type__?: never, [key: string]: NonObjectValue<NullableOrUndefineable> | ObjectStructure};
export type ObjectValue = {__type__: "obj", object: ObjectStructure, or?: Nullable}

type _Value<OR extends NullableOrUndefineable> = 
  | NonObjectValue<OR>
  | ObjectValue

type ResolveOr<T extends NullableOrUndefineable> = 
  T extends Nullable ? Nullable : NullableOrUndefineable;

export function prim<T extends NullableOrUndefineable = never>(
  value: Primitive,
  or?: T
): PrimValue<ResolveOr<T>> {
  let resolved: NullableOrUndefineable | undefined = or;
  if (value === "null") {
    if (resolved === "null | undefined") resolved = "undefined";
    if (resolved === "null") resolved = undefined;
  }
  return (resolved ? { __type__: "prim", value, or: resolved } : { __type__: "prim", value }) as PrimValue<ResolveOr<T>>;
}

export function arr<OR extends NullableOrUndefineable>(elements: Value, or?: OR): ArrayValue<OR> {
  return or ? {__type__: "arr", elements, or: or} : {__type__: "arr", elements};
}

export function map<OR extends NullableOrUndefineable>(from: "string", to: Value, or?: OR): MapValue<OR> {
  return or ? {__type__: "map", from, to, or: or} : {__type__: "map", from, to};
}

export function obj(object: ObjectStructure, or?: Nullable): ObjectValue {
  return or ? {__type__: "obj", object, or: or} : {__type__: "obj", object};
}

export function isNullable<OR extends NullableOrUndefineable>(value: _Value<OR>): boolean {
  if ("or" in value === false) return false;
  return value?.or === "null" || value?.or === "null | undefined";
}

export function isUndefineable<OR extends NullableOrUndefineable>(value: _Value<OR>): boolean {
  if ("or" in value === false) return false;
  return value?.or === "undefined" || value?.or === "null | undefined";
}
