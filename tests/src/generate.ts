import { Config } from '../src';
import { tsTestModule } from './ts/module';
import { fileURLToPath } from 'url';
import { Environments, Environment } from './config';

const config = new Config<Environment>(
    {
        defaultEnvironment: Environments[0],
        environments: Environments,
        environmentVariable: 'ENV',
        parts: [{language: 'ts', name: "tsTests", path: "ts", src: "./", modules: [tsTestModule]}],
        root: fileURLToPath(new URL("../..", import.meta.url)),
    }
)