#!/bin/sh
# What each bee's game gives, with its first upgrade and with all of them.
(SET=first npx vitest run --config sim/vitest.config.ts yield 2>&1 | grep -E "rror|failed") &
(SET=all npx vitest run --config sim/vitest.config.ts yield 2>&1 | grep -E "rror|failed") &
wait
cat sim/out/yield-first.txt sim/out/yield-all.txt
