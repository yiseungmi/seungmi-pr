#!/usr/bin/env bash
# 이승미 PR 페이지 배포: main push → gh-pages 발행 → 공개 URL 확인
# GitHub Pages는 이 저장소에서 gh-pages 브랜치를 소스로 켜져 있습니다.
set -uo pipefail

OWNER="yiseungmi"
REPO="seungmi-pr"
URL="https://${OWNER}.github.io/${REPO}/"
cd "$(dirname "$0")" || exit 1

echo "== 1. main 푸시 =="
git add -A
if git commit -m "Update PR page" >/dev/null 2>&1; then echo "변경 사항 커밋"; else echo "커밋할 변경 없음"; fi
if ! git remote get-url origin >/dev/null 2>&1; then
  git remote add origin "https://github.com/${OWNER}/${REPO}.git"
fi
if ! git push -u origin main; then
  echo "!! push 실패 — Pickle GitHub 앱 설치에 이 저장소가 포함됐는지 확인하세요."
  echo "   https://github.com/apps/pickle/installations/new"
  exit 1
fi

echo "== 2. gh-pages 발행 =="
if ! git push origin main:gh-pages; then
  echo "!! gh-pages 푸시 실패"; exit 1
fi

echo "== 3. Pages 상태 =="
if gh api "repos/${OWNER}/${REPO}/pages" >/dev/null 2>&1; then
  gh api "repos/${OWNER}/${REPO}/pages" --jq '"소스: " + .source.branch + " / 상태: " + .status'
else
  echo "Pages가 아직 꺼져 있습니다. 저장소 Settings → Pages → Source: Deploy from a branch → gh-pages / (root) → Save"
fi

echo "== 4. 공개 URL 확인 =="
for i in $(seq 1 20); do
  code=$(curl -s -o /dev/null -w "%{http_code}" "$URL")
  echo "  시도 ${i}: HTTP ${code}"
  if [ "$code" = "200" ]; then echo "배포 완료: $URL"; exit 0; fi
  sleep 15
done
echo "아직 200이 아닙니다. 몇 분 뒤 ${URL} 을 다시 확인하세요."
exit 2
