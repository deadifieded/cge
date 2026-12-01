import { MemberValue, Code } from "../../index";
import { Requirements } from "../../index";
import { Language, Languages } from "../../../Language";
import { getPyCode } from "./getPyCode";
import { getTsCode } from "./getTsCode";

export class Type {
  name: Code;
  definition: MemberValue | undefined;
  /** `true` emits a runtime checker (`assertIs<Name>`) in every language. */
  withRuntimeTypeChecker: boolean | Languages | undefined;

  constructor(
    name: string | Code,
    definition?: MemberValue,
    withRuntimeTypeChecker?: boolean | Languages,
  ) {
    this.name = name instanceof Object ? name : { py: name, ts: name };
    this.definition = definition;
    this.withRuntimeTypeChecker = withRuntimeTypeChecker;
  }

  getName(language: Language) {
    return this.name[language];
  }

  hasRuntimeTypeChecker(language: Language): boolean {
    const checker = this.withRuntimeTypeChecker;
    return typeof checker === "boolean" ? checker : !!checker?.[language];
  }

  getCode(language: Language, requirements: Requirements): string {
    if (!this.definition) {
      throw new Error(`External types cannot be emitted. Type ${this.name[language]} is marked as external because its definition is undefined.`);
    }
    switch (language) {
      case "py":
        return getPyCode(
          this.definition,
          this.name["py"],
          requirements,
          this.hasRuntimeTypeChecker("py"),
        );
      case "ts":
        return getTsCode(
          this.definition,
          this.name["ts"],
          this.hasRuntimeTypeChecker("ts"),
        );
      default:
        throw new Error(`Unsupported language for Type code generation: ${language}. Code may not be generated correctly.\n`);
    }
  }
} //{ [key: string]: stringMap } | string | stringMap[];
