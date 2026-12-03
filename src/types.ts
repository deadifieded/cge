import type { Module } from "./Module";
import type { FileReader, FileWriter, Language } from "./utils";

export interface ResourceSchema {
  name: string;
  users: string[];
}
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ResourceShared {}

/** What a part provides for a resource, and the modules that handle it. */
export interface ResourceEntry<Schema, Shared, Environment extends string> {
  schemas: (Schema & ResourceSchema)[];
  /** `undefined` when the part doesn't provide the resource. */
  shared: Record<Environment, Shared> | undefined;
  providerFactories: NamedSchemaIngesterFactory<Schema, Shared, Environment>[];
  userFactories: NamedSchemaIngesterFactory<Schema, Shared, Environment>[];
}

/** How a part picks its environment at runtime. */
export interface EnvironmentConfig<Environment extends string> {
  names: readonly Environment[];
  /** The environment variable the generated code reads. */
  variable: string;
  /** The environment used when `variable` is unset. */
  default: Environment;
}

/**
 * Everything an ingester gets when it is built. The file writers and
 * `language` belong to the part the ingester writes into; `shared` belongs to
 * the providing part.
 */
export interface SchemaIngesterContext<Shared, Environment extends string> {
  /** The name of the part that provides the resource. */
  provider: string;
  srcFileWriter: FileWriter;
  generatedFileWriter: FileWriter;
  language: Language;
  environments: EnvironmentConfig<Environment>;
  shared: Record<Environment, Shared>;
}

export interface SchemaIngester<Schema> {
  ingest: (schema: Schema) => void;
  /** Called once, after every schema has been ingested. */
  stageChanges?: () => void;
}

export type SchemaIngesterFactory<
  Schema,
  Shared,
  Environment extends string,
> = (
  context: SchemaIngesterContext<Shared, Environment>,
) => SchemaIngester<Schema>;

export interface NamedSchemaIngesterFactory<
  Schema,
  Shared,
  Environment extends string,
> {
  module: Module<Environment>;
  factory: SchemaIngesterFactory<Schema, Shared, Environment>;
}

export interface PartResourceConfig<
  Schema,
  Shared,
  Environment extends string,
> {
  schemas: Schema[];
  shared: Record<Environment, Shared>;
}

export type GetPartResourceConfig<
  Schema,
  Shared,
  Environment extends string,
> = (
  partFileReader: FileReader,
  partName: string,
) => PartResourceConfig<Schema, Shared, Environment> | undefined;

export interface GlobalPartResourceConfig<
  Schema,
  Shared,
  Environment extends string,
> extends PartResourceConfig<Schema, Shared, Environment> {
  provider: string;
}

export type GlobalPartResourceConfigs<
  Schema,
  Shared,
  Environment extends string,
> = GlobalPartResourceConfig<Schema, Shared, Environment>[];
