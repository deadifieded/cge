import {
  MemberValue,
  indent,
  CodeHolder,
  ObjectStructure,
  isUndefineable,
  isNullable,
  obj,
} from "../../index";



export function getTsCode(
  definition: MemberValue,
  name: string,
  withRuntimeTypeChecker?: boolean,
): string {
  const codeHolder = new CodeHolder("ts");
  codeHolder.append(`type ${name} = ${emitTypeTs(definition)}`);
  if (withRuntimeTypeChecker) {
    codeHolder
      .line(`// eslint-disable-next-line @typescript-eslint/no-explicit-any`)
      .block(
        `function assertIs${name}(value: any): asserts value is ${name}`,
        emitTypeCheckTs("value", definition),
      );
  }
  return codeHolder.code;
}

function getOrUnion(definition: MemberValue): string {
  if (isNullable(definition)) return " | null";
  return "";
}

export function emitTypeTs(definition?: MemberValue): string {
  if (!definition) {
    throw new Error(`External types cannot be emitted. Type definition is undefined.`);
  }
  switch (definition.__type__) {
    case "prim":
      return definition.value + getOrUnion(definition);
    case "arr":
      return "Array<" + emitTypeTs(definition.elements) + ">" + getOrUnion(definition);
    case "map":
      return `{ [key: ${definition.from}]: ${emitTypeTs(definition.to)} }` + getOrUnion(definition);
    case "obj":
      return emitTypeForObjectTs(definition.object) + getOrUnion(definition);
  }
  throw new Error(`Unsupported type definition: ${definition} when emitting TypeScript type. Only "string", nested objects, and arrays are supported. ` + JSON.stringify(definition));
}

export function emitTypeForObjectTs(
  object: ObjectStructure,
) {
  let type_text = "{";
  for (const [key, subDefinition] of Object.entries(object)) {
          switch (subDefinition?.__type__) {
            case undefined:
               type_text += indent(
                2,
                "\n" + key + ": " + emitTypeForObjectTs(subDefinition) + ";",
              );
              break;
            default:
              type_text += indent(
                2,
                "\n" + key + (isUndefineable(subDefinition) ? "?" : "") + ": " + emitTypeTs(subDefinition) + ";",
              );
              break;
          }
        }
  type_text += "\n}";
  return type_text;
}

function throwTs(message: string): string {
  return `throw new Error(${JSON.stringify(message)});`;
}

function ifNotTs(condition: string, label: string, typeName: string): string {
  return `if (${condition}) ${throwTs(`${label} is not of type ${typeName}`)}`;
}

/**
 * Emits TypeScript statements that throw unless `variableName` matches
 * `definition`. `label` is the human readable path used in error messages.
 */
export function emitTypeCheckTs(
  label: string,
  definition?: MemberValue,
  variableName: string = label,
  depth: number = 0,
): string {
  if (!definition) {
    throw new Error(`External types cannot be emitted. Type definition is undefined.`);
  }
  const check = emitNonNullTypeCheckTs(label, definition, variableName, depth);
  if (isNullable(definition)) {
    return new CodeHolder("ts").block(`if (${variableName} !== null)`, check)
      .code;
  }
  return check;
}

function emitNonNullTypeCheckTs(
  label: string,
  definition: MemberValue,
  variableName: string,
  depth: number,
): string {
  const v = variableName;
  switch (definition.__type__) {
    case "prim":
      if (definition.value === "null") return ifNotTs(`${v} !== null`, label, "null");
      return ifNotTs(`typeof ${v} !== "${definition.value}"`, label, definition.value);
    case "arr": {
      const itemVar = "item" + depth;
      return new CodeHolder("ts")
        .line(ifNotTs(`!Array.isArray(${v})`, label, "Array"))
        .block(
          `for (const ${itemVar} of ${v})`,
          emitTypeCheckTs(label + "[]", definition.elements, itemVar, depth + 1),
        ).code;
    }
    case "map": {
      const keyVar = "key" + depth;
      const valueVar = "value" + depth;
      return new CodeHolder("ts")
        .line(ifNotObjectTs(label, v))
        .block(
          `for (const [${keyVar}, ${valueVar}] of Object.entries(${v}))`,
          new CodeHolder("ts")
            .line(ifNotTs(`typeof ${keyVar} !== "${definition.from}"`, label + " key", definition.from))
            .line(
              emitTypeCheckTs(
                label + `[${definition.from}]`,
                definition.to,
                valueVar,
                depth + 1,
              ),
            ),
        ).code;
    }
    case "obj":
      return emitTypeCheckForObjectTs(label, definition.object, v, depth);
  }
}

function ifNotObjectTs(label: string, variableName: string): string {
  return ifNotTs(
    `typeof ${variableName} !== "object" || ${variableName} === null || Array.isArray(${variableName})`,
    label,
    "Object",
  );
}

function emitTypeCheckForObjectTs(
  label: string,
  structure: ObjectStructure,
  variableName: string,
  depth: number,
): string {
  const codeHolder = new CodeHolder("ts").line(ifNotObjectTs(label, variableName));
  for (const [key, property] of Object.entries(structure)) {
    if (!property) continue;
    const subDefinition: MemberValue =
      property.__type__ === undefined ? obj(property) : property;
    const keyLiteral = JSON.stringify(key);
    const subLabel = `${label}[${keyLiteral}]`;
    const subVariable = `${variableName}[${keyLiteral}]`;
    const check = emitTypeCheckTs(subLabel, subDefinition, subVariable, depth);
    const hasKey = `Object.hasOwn(${variableName}, ${keyLiteral})`;
    if (isUndefineable(subDefinition)) {
      codeHolder.block(`if (${hasKey})`, check);
    } else {
      codeHolder
        .line(`if (!${hasKey}) ${throwTs(`${label} is missing property ${key}`)}`)
        .line(check);
    }
  }
  return codeHolder.code;
}
