import { obj } from "codegen-engine";
import type { MemberValue, ObjectStructure } from "codegen-engine";

type DiagramClass = { name: string; members: string[] };

/** The class an object type hangs off, and whether it holds many of them. */
type Parent = { name: string; field: string; many?: boolean };

/**
 * Builds a Mermaid `classDiagram`. Member text avoids `|` and `<>`, which
 * Mermaid's class parser misreads; optional and nullable types get a `?`.
 */
export class ClassDiagram {
  classes: DiagramClass[] = [];
  relations: string[] = [];

  addClass(name: string, members: string[] = []) {
    this.classes.push({ name, members });
  }

  /**
   * Returns the member type for `value`. Object types become classes named
   * `className` (array elements get an `_item` suffix), linked to `parent`
   * by composition under `field`.
   */
  typeOf(
    value: MemberValue,
    className: string,
    parent?: Parent,
  ): string {
    // Any `or` (null and/or undefined) is shown as a trailing `?`.
    const optional = value.or ? "?" : "";
    switch (value.__type__) {
      case "prim":
        return value.value + optional;
      case "arr":
        return (
          this.typeOf(
            value.elements,
            className + "_item",
            parent && { ...parent, many: true },
          ) +
          "[]" +
          optional
        );
      case "map":
        return (
          this.typeOf(
            value.to,
            className + "_value",
            parent && { ...parent, many: true },
          ) +
          `[${value.from}]` +
          optional
        );
      case "obj":
        return this.typeOfObject(value.object, className, parent) + optional;
    }
  }

  /** Adds `structure` as a class (after its nested classes) and returns its name. */
  private typeOfObject(
    structure: ObjectStructure,
    className: string,
    parent?: Parent,
  ): string {
    const members = Object.entries(structure).map(([key, member]) => {
      // A plain nested structure is an object without an `or`.
      const value: MemberValue = member.__type__ ? member : obj(member);
      const type = this.typeOf(value, className + "_" + key, {
        name: className,
        field: key,
      });
      return `+${type} ${key}`;
    });
    this.addClass(className, members);
    if (parent) {
      const many = parent.many ? ` "*"` : "";
      this.relations.push(
        `${parent.name} *--${many} ${className} : ${parent.field}`,
      );
    }
    return className;
  }

  render(): string {
    const lines = ["classDiagram"];
    for (const { name, members } of this.classes) {
      if (members.length === 0) {
        lines.push(`  class ${name}`);
        continue;
      }
      lines.push(`  class ${name} {`);
      members.forEach((member) => lines.push(`    ${member}`));
      lines.push("  }");
    }
    this.relations.forEach((relation) => lines.push(`  ${relation}`));
    return lines.join("\n");
  }
}
