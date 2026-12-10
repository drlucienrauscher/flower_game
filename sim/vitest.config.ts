import { defineConfig } from 'vitest/config'

// Runs the playthrough bot only (npx vitest run -c sim/vitest.config.ts); `npm test` never picks it up.
export default defineConfig({
  test: { include: ['sim/**/*.sim.ts'], testTimeout: 600_000 },
})
