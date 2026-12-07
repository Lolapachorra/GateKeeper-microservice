import path from 'node:path';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

const src = (dir = '') => path.resolve(import.meta.dirname, 'src', dir);

export default defineConfig({
  // Nest's DI needs `emitDecoratorMetadata`, which only SWC (not oxc/esbuild) emits.
  plugins: [
    swc.vite({
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: 'es2022',
      },
      module: { type: 'es6' },
    }),
  ],
  resolve: {
    // Mirrors `paths` in tsconfig.json.
    alias: [
      { find: /^@\//, replacement: `${src()}/` },
      { find: /^@domain\//, replacement: `${src('domain')}/` },
      { find: /^@application\//, replacement: `${src('application')}/` },
      { find: /^@infra\//, replacement: `${src('infra')}/` },
      { find: /^@modules\//, replacement: `${src('web/modules')}/` },
      { find: /^@web\//, replacement: `${src('web')}/` },
      { find: /^@config\//, replacement: `${src('config')}/` },
    ],
  },
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/e2e/**', 'src/testing/**'],
    },
    projects: [
      {
        extends: true,
        test: { name: 'unit', include: ['src/**/*.spec.ts'], exclude: ['src/e2e/**'] },
      },
      {
        extends: true,
        test: { name: 'e2e', include: ['src/e2e/**/*.e2e.spec.ts'] },
      },
    ],
  },
});
