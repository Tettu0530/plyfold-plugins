#!/bin/sh
# Zip plugin folders into dist/<id>-<version>.plyfold-plugin, with plugin.json at the top of the archive.
# Usage: scripts/pack.sh [id ...]   (every plugin when none is given)
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
ids=${*:-$(ls plugins)}
for id in $ids; do
	version=$(node -p "require('./plugins/$id/plugin.json').version")
	out="dist/$id-$version.plyfold-plugin"
	rm -f "$out"
	(cd "plugins/$id" && zip -q -r -X "../../$out" . -x '.*' -x '*/.*')
	echo "$out"
done
