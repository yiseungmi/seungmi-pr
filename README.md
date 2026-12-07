# 이승미 · 콘텐츠 마케터 PR 페이지

솔직함에서 출발해 데이터로 다듬는 콘텐츠 마케터 이승미의 자기 PR 페이지입니다.

- 공개 주소: https://yiseungmi.github.io/seungmi-pr/
- 구성: 히어로 · 한눈에 보는 숫자(지표 변화) · 5단계 경로 · 대표 작업물 6개 · 시딩 프레임 제안 · 강점·교육·현장·도구 · 함께 일하기 · AI 앰배서더 위젯
- `index.html` 한 파일에 HTML/CSS/JS가 모두 들어 있습니다. 서버나 빌드 과정이 없습니다.
- AI 앰배서더는 이 페이지에 적힌 내용만 근거로 답하고, 모르는 질문은 지어내지 않고 이메일 문의로 안내합니다.

## 배포 방식

GitHub Pages가 이 저장소의 **`gh-pages` 브랜치**를 소스로 켜져 있습니다.
`main`을 고친 뒤 아래처럼 발행합니다.

```bash
./deploy.sh            # main push → gh-pages 발행 → URL 확인
git push origin main:gh-pages   # 스크립트 없이 발행만 할 때
```

## 고칠 때

- 페이지 문구: `index.html`의 해당 부분
- AI 앰배서더 답변: `index.html` 아래쪽 `var KB = [...]` 목록
