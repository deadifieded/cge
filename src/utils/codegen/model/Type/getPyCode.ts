import {
  CodeHolder,
  Requirements,
  MemberValue,
  ObjectStructure,
  pythonPrimitiveMap,
  isNullable,
  isUndefineable,
  obj,
} from "../../index";
import { emitTypeTs, emitTypeForObjectTs } from "./getTsCode";

type PyContext = {
  /** Flat TypedDict definitions, in dependency order. */
  code: CodeHolder;
  requirements: Requirements;
};

/**
 * Emits flat `TypedDict` classes for every object in the definition, a
 * `name: TypeAlias = …` when the type isn't itself a class, and a `<name>_`
 * namespace class that mirrors the nesting (`name_.field_.type_`).
 */
export function getPyCode(
  definition: MemberValue,
  name: string,
  requirements: Requirements,
  withRuntimeTypeChecker?: boolean,
): string {
  requirements.addRequirement("annotations", "__future__");
  const ctx: PyContext = { code: new CodeHolder("py"), requirements };
  const rootNamespace = new CodeHolder("py");

  // A nullable object can't be a class and its own Optional alias at once.
  const flatTotal =
    definition.__type__ === "obj" && isNullable(definition)
      ? name + "_obj"
      : name;
  const flatName = appendTypePy(
    ctx,
    definition,
    null,
    flatTotal,
    rootNamespace,
    false,
    false,
  );
  if (flatName !== name) {
    requirements.addRequirement("TypeAlias", "typing");
    ctx.code.line(name + ": TypeAlias = " + flatName);
  }
  if (rootNamespace.code.trim()) {
    ctx.code.block(`class ${name}_`, rootNamespace);
  }
  if (withRuntimeTypeChecker) {
    ctx.code.line().line(getTypeCheckerPy(definition, name, requirements));
  }
  return ctx.code.code;
}

function tsDocstring(ts: string): string {
  return ['"""', "```ts:", ts, "```", '"""'].join("\n");
}

/**
 * Returns the Python annotation for `definition`, emitting any TypedDicts it
 * needs into `ctx.code` and their namespace entries into `namespace`.
 *
 * @param additional the namespace class name for an object, or null to write
 *   straight into `namespace` (the root object).
 * @param total the flat class name for an object.
 * @param isMember whether this is a TypedDict field (undefined → NotRequired).
 * @param suffixed whether an enclosing array/map already added its suffix.
 */
function appendTypePy(
  ctx: PyContext,
  definition: MemberValue,
  additional: string | null,
  total: string,
  namespace: CodeHolder,
  isMember: boolean,
  suffixed: boolean,
): string {
  if (!definition) {
    throw new Error(`External types cannot be emitted. Type definition is undefined.`);
  }
  let base: string;
  switch (definition.__type__) {
    case "prim":
      base = pythonPrimitiveMap[definition.value];
      if (!base)
        throw new Error(`Unsupported primitive ${definition.value} when emitting Python type. Only ${Object.keys(pythonPrimitiveMap).join(", ")} are supported.`);
      break;
    case "arr":
      ctx.requirements.addRequirement("List", "typing");
      base =
        "List[" +
        appendTypePy(
          ctx,
          definition.elements,
          suffixed ? additional : (additional ?? "") + "item",
          suffixed ? total : total + "_item",
          namespace,
          false,
          true,
        ) +
        "]";
      break;
    case "map":
      ctx.requirements.addRequirement("Dict", "typing");
      base =
        "Dict[str, " +
        appendTypePy(
          ctx,
          definition.to,
          suffixed ? additional : (additional ?? "") + "value",
          suffixed ? total : total + "_value",
          namespace,
          false,
          true,
        ) +
        "]";
      break;
    case "obj":
      base = appendObjectPy(ctx, definition.object, additional, total, namespace);
      break;
    default:
      throw new Error(`Unsupported type definition: ${JSON.stringify(definition)} when emitting Python type. Only prim, arr, map and obj values are supported.`);
  }
  if (isNullable(definition) && base !== "None") {
    ctx.requirements.addRequirement("Optional", "typing");
    base = `Optional[${base}]`;
  }
  if (isUndefineable(definition)) {
    if (isMember) {
      ctx.requirements.addRequirement("NotRequired", "typing");
      base = `NotRequired[${base}]`;
    } else {
      ctx.requirements.addRequirement("EllipsisType", "types");
      base = `${base} | EllipsisType`;
    }
  }
  return base;
}

function appendObjectPy(
  ctx: PyContext,
  structure: ObjectStructure,
  additional: string | null,
  total: string,
  namespace: CodeHolder,
): string {
  ctx.requirements.addRequirement("TypedDict", "typing");
  ctx.requirements.addRequirement("TypeAlias", "typing");
  const childNamespace = new CodeHolder("py").line(
    `type_: TypeAlias = ${total}`,
  );
  // Appended to ctx.code AFTER its fields, so that any nested TypedDicts it
  // references are defined above it.
  const classHolder = new CodeHolder("py")
    .line(`class ${total}(TypedDict):`)
    .line(tsDocstring(emitTypeForObjectTs(structure)), 2);

  for (const [key, property] of Object.entries(structure)) {
    if (!property) continue;
    const subDefinition: MemberValue =
      property.__type__ === undefined ? obj(property) : property;
    const fieldType = appendTypePy(
      ctx,
      subDefinition,
      key + "_",
      total + "_" + key,
      childNamespace,
      true,
      false,
    );
    classHolder
      .line(key + ": " + fieldType, 2)
      .line(tsDocstring(emitTypeTs(subDefinition)), 2);
  }
  ctx.code.line(classHolder);

  if (additional === null) namespace.line(childNamespace);
  else namespace.block(`class ${additional}`, childNamespace);
  return total;
}

function getTypeCheckerPy(
  definition: MemberValue,
  name: string,
  requirements: Requirements,
): string {
  requirements.addRequirement("Any", "typing");
  requirements.addRequirement("cast", "typing");
  let check = emitTypeCheckPy("value", definition, "value");
  if (isUndefineable(definition)) {
    check = new CodeHolder("py").block("if value is not ...", check).code;
  }
  return new CodeHolder("py").block(
    `def assertIs${name}(value: Any) -> ${name}`,
    new CodeHolder("py").line(check).line(`return cast(${name}, value)`),
  ).code;
}

function raisePy(message: string): string {
  return `raise TypeError(${JSON.stringify(message)})`;
}

function ifNotPy(condition: string, label: string, typeName: string): string {
  return new CodeHolder("py").block(
    `if ${condition}`,
    raisePy(`${label} is not of type ${typeName}`),
  ).code;
}

/**
 * Emits Python statements that raise a TypeError unless `variableName` matches
 * `definition`. `label` is the human readable path used in error messages.
 */
export function emitTypeCheckPy(
  label: string,
  definition: MemberValue,
  variableName: string = label,
  depth: number = 0,
): string {
  if (!definition) {
    throw new Error(`External types cannot be emitted. Type definition is undefined.`);
  }
  const check = emitNonNullTypeCheckPy(label, definition, variableName, depth);
  if (isNullable(definition)) {
    return new CodeHolder("py").block(`if ${variableName} is not None`, check)
      .code;
  }
  return check;
}

function emitNonNullTypeCheckPy(
  label: string,
  definition: MemberValue,
  variableName: string,
  depth: number,
): string {
  const v = variableName;
  switch (definition.__type__) {
    case "prim":
      switch (definition.value) {
        case "string":
          return ifNotPy(`not isinstance(${v}, str)`, label, "str");
        case "number":
          return ifNotPy(
            `not isinstance(${v}, (int, float)) or isinstance(${v}, bool)`,
            label,
            "float",
          );
        case "boolean":
          return ifNotPy(`not isinstance(${v}, bool)`, label, "bool");
        case "null":
          return ifNotPy(`${v} is not None`, label, "None");
      }
    case "arr": {
      const itemVar = "item" + depth;
      return new CodeHolder("py")
        .line(ifNotPy(`not isinstance(${v}, list)`, label, "list"))
        .block(
          `for ${itemVar} in ${v}`,
          emitTypeCheckPy(label + "[]", definition.elements, itemVar, depth + 1),
        ).code;
    }
    case "map": {
      const keyVar = "key" + depth;
      const valueVar = "value" + depth;
      return new CodeHolder("py")
        .line(ifNotPy(`not isinstance(${v}, dict)`, label, "dict"))
        .block(
          `for ${keyVar}, ${valueVar} in ${v}.items()`,
          new CodeHolder("py")
            .line(ifNotPy(`not isinstance(${keyVar}, str)`, label + " key", "str"))
            .line(
              emitTypeCheckPy(
                label + `[${definition.from}]`,
                definition.to,
                valueVar,
                depth + 1,
              ),
            ),
        ).code;
    }
    case "obj":
      return emitObjectTypeCheckPy(label, definition.object, v, depth);
  }
}

function emitObjectTypeCheckPy(
  label: string,
  structure: ObjectStructure,
  variableName: string,
  depth: number,
): string {
  const codeHolder = new CodeHolder("py").line(
    ifNotPy(`not isinstance(${variableName}, dict)`, label, "dict"),
  );
  for (const [key, property] of Object.entries(structure)) {
    if (!property) continue;
    const subDefinition: MemberValue =
      property.__type__ === undefined ? obj(property) : property;
    const keyLiteral = JSON.stringify(key);
    const subLabel = `${label}[${keyLiteral}]`;
    const subVariable = `${variableName}[${keyLiteral}]`;
    const check = emitTypeCheckPy(subLabel, subDefinition, subVariable, depth);
    if (isUndefineable(subDefinition)) {
      codeHolder.block(`if ${keyLiteral} in ${variableName}`, check);
    } else {
      codeHolder
        .block(
          `if ${keyLiteral} not in ${variableName}`,
          raisePy(`${label} is missing property ${key}`),
        )
        .line(check);
    }
  }
  return codeHolder.code;
}
