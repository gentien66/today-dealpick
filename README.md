# 오늘의 특가픽 (today-dealpick)

쿠팡 파트너스(`AF2583957`) 큐레이션 페이지 — 매일 골라 담는 생활·주방 / 가전·디지털 / 식품·생필품 특가.

- 배포: GitHub Pages (정적, 빌드 없음)
- 데이터: `data/deals.json` 하나만 고치면 화면이 바뀐다.

## 구조

```
index.html               화면 (모바일 퍼스트, 반응형)
assets/style.css         스타일
assets/app.js            deals.json 렌더링 · 카테고리 필터
data/deals.json          상품 데이터 (여기만 갱신)
scripts/update_deals.mjs 갱신·검증 스크립트 (Node, 의존성 없음)
.github/workflows/update-deals.yml  매일 07:00 KST 자동 갱신
```

## 지켜야 하는 것

- **대가성 문구**: `index.html` 최상단 첫 줄에 고정되어 있고, `deals.json`의 `partner_disclosure` 값으로도 덮어쓴다. 지우지 말 것.
- **링크**: `link`는 `https://link.coupang.com/...` 또는 `https://*.coupang.com/...` 만 허용된다. 스크립트가 이외의 링크는 버린다. 링크가 비어 있으면 카드에 "상품 링크 준비 중" 상태로 표시되고, 페이지 상단에 샘플 안내 배너가 뜬다(`is_sample: true`).
- **가격 표기**: `original_price`가 있으면 할인율은 자동 계산된다. 실제 판매가와 다르면 쿠팡 페이지 기준으로 고칠 것.

## 상품 넣는 법

1. 후보 파일을 만든다 (`data/candidates.json` 등, `{"deals":[...]}` 형식).
2. 검증만: `node scripts/update_deals.mjs --from data/candidates.json --check`
3. 반영: `node scripts/update_deals.mjs --from data/candidates.json`
4. 커밋·푸시하면 Pages에 바로 반영된다.

## 자동 갱신 (쿠팡 파트너스 Open API)

파트너스 최종승인(누적 15만 원) 후 Access Key / Secret Key가 나오면 저장소 Secrets에
`COUPANG_PARTNERS_ACCESS_KEY`, `COUPANG_PARTNERS_SECRET_KEY`를 넣고
`scripts/update_deals.mjs`의 `fetchCoupangDeals()`를 실제 호출로 채우면 된다.
키가 없으면 워크플로는 검증만 하고 커밋하지 않는다.
