#!/usr/bin/env bash
# Runs one /aw command headless in the given repo, saves the trace, prints the final text.
set -uo pipefail
ROOT=~/Desktop/Projects/agentic-workflow; DIR="$1"; NAME="$2"; shift 2
cd "$DIR" && claude -p "$*" --plugin-dir "$ROOT" --permission-mode acceptEdits \
  --allowedTools 'Bash(git *)' 'Bash(node *)' 'Bash(bash *)' Read Write Edit Glob Grep Agent Skill \
  --output-format stream-json --verbose --max-turns 80 > "$DIR/.walk-$NAME.jsonl" 2>&1
node -e '
const l=require("fs").readFileSync(process.argv[1],"utf8").split("\n").filter(Boolean).map(x=>{try{return JSON.parse(x)}catch{return null}}).filter(Boolean);
const r=l.find(x=>x.type==="result"); console.log("== '"$NAME"' · turns",r?.num_turns,"· $",(r?.total_cost_usd??0).toFixed(2),"· error:",r?.is_error); console.log((r?.result||"").slice(0,3000));' "$DIR/.walk-$NAME.jsonl"
