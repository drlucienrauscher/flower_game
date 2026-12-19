# sim/cal.sh TAG : prices from eight steady games, into sim/out/prices-TAG.json
for s in 1 2 3 4 5 6 7 8; do TAG=$1 WAY=calibrate SEED=$s npx vitest run -c sim/vitest.config.ts sim/paths.sim.ts 2>&1 | grep -E "rror|×" & done; wait; python sim/calibrate.py "$1"
