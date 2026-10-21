#!/usr/bin/env bash
# Shared fixture: a git repo on main with a workflow.config.json (sourced by each case's scaffold.sh).
set -euo pipefail
git init -q -b main
git config user.email eval@example.com
git config user.name eval
cat > workflow.config.json <<'JSON'
{ "version": 1,
  "project": { "name": "barbershop", "type": "web", "ui_language": "ru" },
  "commands": { "test": "true" },
  "verify": { "method": "none" },
  "paths": { "source": ["src/"], "tests": ["src/"], "protected": [".env"] },
  "branches": { "base": "main", "protected": ["main"] } }
JSON
mkdir -p src specs && echo "export const app = 1;" > src/app.ts
git add -A && git commit -qm init
