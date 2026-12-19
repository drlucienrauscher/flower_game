# sim/batch.sh TAG "ways" "seeds", prices from $PRICES
for w in $2; do for s in $3; do TAG=$1 WAY=$w SEED=$s npx vitest run -c sim/vitest.config.ts sim/paths.sim.ts 2>&1 | grep -E "rror|×" & done; done; wait
