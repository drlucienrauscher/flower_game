# sim/tune.sh TAG '{"family":..,"nature":..,"bees":..}' "ways" "seeds" : prices for these strengths, then games with them
export TUNE="$2"; echo "== $1 $2"; [ -f "sim/out/prices-$1.json" ] || bash sim/cal.sh "$1" | grep -v curve; export PRICES="sim/out/prices-$1.json"; bash sim/batch.sh "$1" "$3" "$4"; python sim/report.py "$1"
