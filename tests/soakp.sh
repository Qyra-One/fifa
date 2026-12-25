#!/bin/sh
# N matches in each of 3 processes, merged averages: tests/soakp.sh <perProc> <difficulty> <ko|x>
D=$(mktemp -d); for i in 0 1 2; do JSON=1 npx tsx tests/soak.ts ${1:-4} ${2:-2} ${3:-x} $((i*${1:-4})) > $D/$i 2>&1 & done; wait
cat $D/* | grep -v '^@' | cut -d'|' -f1 | tr '\n' ';'; echo; node -e '
const a={};let n=0;for(const f of [0,1,2])for(const l of require("fs").readFileSync(process.argv[1]+"/"+f,"utf8").split("\n"))if(l[0]=="@"){const[N,o]=JSON.parse(l.slice(1));n+=N;for(const k in o)a[k]=(a[k]||0)+o[k]}else if(/STUCK|Error|UNFIN/.test(l))console.log(l);
console.log(n+" matches:",Object.entries(a).map(([k,v])=>k+" "+(v/n).toFixed(2)).join("  "))' $D
