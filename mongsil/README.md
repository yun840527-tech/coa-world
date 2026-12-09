# ☁️ 몽실 특가 허브 (`mongsil/`)

몽실(`@mongsil.good`) 스레드 프로필 링크용 페이지.
라이브: https://yun840527-tech.github.io/coa-world/mongsil/

## 구조
- `index.html` — 페이지 본체(디자인·필터·복사 버튼·PDF 섹션). 데이터는 아래 JSON을 fetch.
- `deals.json` — 특가 목록. **여기만 고치면 사이트에 바로 반영**됩니다(캐시 방지 쿼리 사용).
- `pdfs/` — 피클 세팅 프롬프트 PDF 3종(A4 2장, 텍스트 복사 가능).
  - `01-ssalmeok-dashboard.pdf` · `02-contest-board.pdf` · `03-experience-group.pdf`
  - 상단 "피클 세팅 프롬프트 무료 배포 (PDF 3종)" 섹션에서 다운로드/미리보기로 연결됩니다.
  - 원본 생성기는 워크스페이스 `work/mongsil-pdf/`(HTML+CSS+Playwright 인쇄). 고칠 때는 그쪽에서 다시 뽑아 이 폴더에 덮어씁니다.

## deals.json 항목
```json
{
  "id": "deal-1209-1230",
  "title": "상품명",
  "category": "가전·IT | 뷰티 | 생활·주방 | 식품",
  "discount": "50%",
  "price": "291,460원",
  "originPrice": "589,000원",
  "rocket": true,
  "note": "정가·배송·도착 등 한 줄 요약",
  "link": "https://link.coupang.com/a/...",
  "updatedAt": "2026-12-09T15:40:00+09:00"
}
```
- `updatedAt`(최상위)은 화면의 `12월 9일 15:44 기준` 표기에 쓰입니다.
- 링크는 반드시 윤영록님 본인 쿠팡 파트너스 단축 링크(`link.coupang.com`, `lptag=AF4278748`)만 넣습니다.
- 새 항목은 배열 **맨 앞**에 추가합니다.
- `index.html` 안 `FALLBACK`은 JSON 로드 실패 시에만 쓰는 예비 사본입니다. JSON을 고칠 때 함께 맞추거나 그대로 둬도 됩니다(평상시엔 쓰이지 않음).

## 갱신 경로
`scheduled-actions/🛒-쿠팡-역대급-핫딜-알림` 실행 시 본인 파트너스 링크를 발급해 `deals.json` 상단에 추가하고 커밋·푸시합니다.

## 고지
쿠팡 파트너스 필수 문구가 푸터에 항상 노출되어야 합니다:
`이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.`
