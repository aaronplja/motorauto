#!/bin/bash
# Usage : ./scripts/ship.sh "message du commit"   (build + tests + commit + push sur refonte)
# Option : ./scripts/ship.sh "message" deploy      (déploie aussi functions et règles Firebase)
set -e
cd "$(dirname "$0")/.."
MSG="${1:-Mise à jour}"
node scripts/build.js
npm test
git add -A
git commit -m "$MSG" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_012jFPoa2gXPh5XKGCCurRtZ"
git push origin refonte
if [ "$2" = "deploy" ]; then firebase deploy --only functions,firestore:rules --project motorautoireyv; fi
echo "Terminé."
