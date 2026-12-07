// defineConfig gives us autocomplete and type checking for the settings below.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',                // our tests only run plain functions, so no browser is needed
    include: ['src/**/*.test.ts']       // every file ending in .test.ts inside src is a test file
  }
})