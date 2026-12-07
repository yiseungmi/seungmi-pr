#!/usr/bin/env bash
# 이승미 PR 페이지 배포: 저장소 생성/확인 → push → GitHub Pages 활성화 → 공개 URL 확인
set -uo pipefail

OWNER="yiseungmi"
REPO="seungmi-pr"
URL="https://${OWNER}.github.io/${REPO}/"
cd "$(dirname "$0")" || exit 1

echo "== 1. 저장소 확인 =="
if gh repo view "${OWNER}/${REPO}" >/dev/null 2>&1; then
  echo "저장소가 이미 있습니다: ${OWNER}/${REPO}"
else
  echo "저장소가 없습니다. 생성 시도..."
  if ! gh repo create "${REPO}" --public --source=. --remote=origin --push; then
    echo "!! 저장소 생성 권한이 없습니다."
    echo "   github.com/new 에서 이름 ${REPO}, Public, README 체크 해제로 만든 뒤 다시 실행하세요."
    exit 1
  fi
fi

echo "== 2. 커밋 & 푸시 =="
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

echo "== 3. GitHub Pages 설정 =="
if gh api "repos/${OWNER}/${REPO}/pages" >/dev/null 2>&1; then
  echo "Pages가 이미 설정되어 있습니다."
else
  if gh api -X POST "repos/${OWNER}/${REPO}/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1 \
     || gh api -X PUT "repos/${OWNER}/${REPO}/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1; then
    echo "Pages를 켰습니다 (main / root)."
  else
    echo "!! Pages API 권한이 없습니다."
    echo "   저장소 Settings → Pages → Source: Deploy from a branch → main / (root) → Save"
  fi
fi

echo "== 4. 공개 URL 확인 =="
for i in $(seq 1 20); do
  code=$(curl -s -o /dev/null -w "%{http_code}" "$URL")
  echo "  시도 ${i}: HTTP ${code}"
  if [ "$code" = "200" ]; then
    echo "배포 완료: $URL"
    exit 0
  fi
  sleep 15
done
echo "아직 200이 아닙니다. 몇 분 뒤 ${URL} 을 다시 확인하세요."
exit 2
