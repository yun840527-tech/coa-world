#!/usr/bin/env python3
"""코스피 웹 터미널 기준 데이터(kospi/js/data.js) 생성기.

- 일봉: 네이버 금융 일별 시세(api.finance.naver.com/siseJson.naver) — 실제 시·고·저·종가/거래량
- 환율: Frankfurter(ECB 일별 고시)
- 뉴스: Google News 한국어 RSS (제목/링크/시각만)

숫자를 지어내지 않는다. 받지 못한 종목은 파일에서 빼고 meta.errors 에 남긴다.
일봉/환율이 하나라도 실패하면 종료코드 1 로 끝나서, GitHub Actions 가
반쯤 빈 데이터를 배포하지 않고 실패로 멈추게 한다. (뉴스 실패는 경고만)

사용:
    python3 kospi/scripts/build_data.py [출력경로]
    (기본 출력경로: kospi/js/data.js — 저장소 루트에서 실행)
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

KST = timezone(timedelta(hours=9))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36"}

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.join(os.path.dirname(HERE), "js", "data.js")
OUT = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_OUT

# 받아 둘 과거 기간(달력일). 900일 ≈ 600거래일(약 2.4년) —
# 차트를 넓게 축소하거나 주봉으로 봐도 2년 넘는 흐름이 보인다.
DATA_DAYS = 900

# (심볼, 네이버 코드, 이름, 종류) — 앱의 기업 소개(companies.js)와 짝을 맞춘 11종목
STOCKS = [
    ("^KS11", "KOSPI", "코스피", "index"),
    ("^KQ11", "KOSDAQ", "코스닥", "index"),
    ("KRW=X", "USDKRW", "원/달러", "fx"),  # 실제 시세는 fx_daily() 로 채운다
    ("005930.KS", "005930", "삼성전자", "stock"),
    ("000660.KS", "000660", "SK하이닉스", "stock"),
    ("005380.KS", "005380", "현대차", "stock"),
    ("000270.KS", "000270", "기아", "stock"),
    ("005490.KS", "005490", "POSCO홀딩스", "stock"),
    ("035420.KS", "035420", "NAVER", "stock"),
    ("035720.KS", "035720", "카카오", "stock"),
    ("373220.KS", "373220", "LG에너지솔루션", "stock"),
    ("207940.KS", "207940", "삼성바이오로직스", "stock"),
    ("068270.KS", "068270", "셀트리온", "stock"),
    ("105560.KS", "105560", "KB금융", "stock"),
]

NEWS_QUERIES = [
    ("market", "코스피"),
    ("005930.KS", "삼성전자"),
    ("000660.KS", "SK하이닉스"),
    ("005380.KS", "현대차"),
    ("000270.KS", "기아"),
    ("005490.KS", "POSCO홀딩스"),
    ("035420.KS", "NAVER"),
    ("035720.KS", "카카오"),
    ("373220.KS", "LG에너지솔루션"),
    ("207940.KS", "삼성바이오로직스"),
    ("068270.KS", "셀트리온"),
    ("105560.KS", "KB금융"),
]

errors = []    # 치명적 — 있으면 배포하지 않는다
warnings = []  # 경고 — 뉴스 등


def get(url, timeout=25):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def num(v):
    """정수 가격은 정수로(194800.0 → 194800) — data.js 를 조금이라도 가볍게."""
    f = float(v)
    i = int(round(f))
    return i if abs(f - i) < 1e-9 else round(f, 2)


def naver_daily(code, start, end):
    """네이버 일별 시세 → [[ms, 시가, 고가, 저가, 종가, 거래량], ...]"""
    url = ("https://api.finance.naver.com/siseJson.naver?symbol=" + urllib.parse.quote(code)
           + f"&requestType=1&startTime={start}&endTime={end}&timeframe=day")
    raw = get(url)
    rows = []
    for line in raw.splitlines():
        line = line.strip().rstrip(",")
        if not line.startswith("["):
            continue
        try:
            arr = json.loads(line)
        except Exception:
            continue
        if not arr or not re.match(r"^\d{8}$", str(arr[0])):
            continue
        try:
            d = datetime.strptime(str(arr[0]), "%Y%m%d").replace(tzinfo=KST)
            c = float(arr[4])
            rows.append([int(d.timestamp() * 1000), num(arr[1]), num(arr[2]), num(arr[3]), num(c),
                         num(arr[5] or 0)])
        except Exception:
            continue
    rows.sort(key=lambda r: r[0])
    return rows


def fx_daily(start, end):
    url = f"https://api.frankfurter.dev/v1/{start}..{end}?base=USD&symbols=KRW"
    d = json.loads(get(url))
    rows = []
    for day, rates in sorted((d.get("rates") or {}).items()):
        v = rates.get("KRW")
        if not v:
            continue
        ts = int(datetime.strptime(day, "%Y-%m-%d").replace(tzinfo=KST).timestamp() * 1000)
        p = num(round(v, 2))
        rows.append([ts, p, p, p, p, 0])
    return rows


POS = ["급등", "상승", "최고", "신고가", "호조", "흑자", "수주", "수혜", "반등", "강세", "개선", "상향",
       "순매수", "매수", "확대", "돌파", "사상최대", "역대급", "기대", "호재", "훈풍", "성장", "증가",
       "계약", "공급", "투자확대", "실적호전"]
NEG = ["급락", "하락", "최저", "신저가", "적자", "손실", "악재", "우려", "부진", "약세", "하향", "순매도",
       "매도", "리콜", "소송", "파업", "제재", "조사", "압수수색", "폭락", "논란", "결함", "감산", "축소",
       "위기", "경고", "중단", "철회", "실적부진", "패닉"]
WARN = ["불확실", "변동성", "관망", "조정", "경계", "리스크", "주목", "관건", "엇갈", "혼조", "주의",
        "전망", "가능성", "압력", "부담", "지연", "차익실현", "숨고르기"]


def classify(text):
    p = sum(2 for w in POS if w in text)
    n = sum(2 for w in NEG if w in text)
    w = sum(1 for x in WARN if x in text)
    if p > n and p >= 2:
        return "호재"
    if n > p and n >= 2:
        return "악재"
    if w >= 2 or (p and n):
        return "주의"
    return "중립"


def clean_title(title, source):
    t = (title or "").strip()
    if source and t.endswith(" - " + source):
        t = t[: -(len(source) + 3)].strip()
    t = re.sub(r"\s+-\s+[^-]{2,25}$", "", t).strip()
    return t


def news(query, limit=8):
    url = ("https://news.google.com/rss/search?q=" + urllib.parse.quote(query)
           + "&hl=ko&gl=KR&ceid=KR:ko")
    root = ET.fromstring(get(url))
    ch = root.find("channel")
    items = []
    for it in (ch.findall("item") if ch is not None else [])[:60]:
        title = (it.findtext("title") or "").strip()
        link = (it.findtext("link") or "").strip()
        pub = it.findtext("pubDate") or ""
        se = it.find("source")
        source = (se.text or "").strip() if se is not None else ""
        try:
            dt = parsedate_to_datetime(pub).astimezone(KST) if pub else datetime.now(KST)
        except Exception:
            dt = datetime.now(KST)
        clean = clean_title(title, source)
        if not clean:
            continue
        items.append({"t": clean, "s": source or "Google News", "p": int(dt.timestamp() * 1000),
                      "l": link, "k": classify(clean)})
    items.sort(key=lambda x: x["p"], reverse=True)
    seen, out = set(), []
    for it in items:
        key = re.sub(r"[\W_]+", "", it["t"])[:40]
        if key in seen:
            continue
        seen.add(key)
        out.append(it)
        if len(out) >= limit:
            break
    return out


def main():
    now = datetime.now(KST)
    end = now.strftime("%Y%m%d")
    since = now - timedelta(days=DATA_DAYS)
    start = since.strftime("%Y%m%d")
    symbols = []
    last_dates = []

    for sym, code, name, kind in STOCKS:
        try:
            if kind == "fx":
                rows = fx_daily(since.strftime("%Y-%m-%d"), now.strftime("%Y-%m-%d"))
            else:
                rows = naver_daily(code, start, end)
            if len(rows) < 30:
                raise RuntimeError(f"rows={len(rows)}")
            symbols.append({"sym": sym, "code": code, "name": name, "kind": kind,
                            "currency": "KRW", "candles": rows})
            if kind != "fx":
                last_dates.append(rows[-1][0])
            d = datetime.fromtimestamp(rows[-1][0] / 1000, KST).strftime("%Y-%m-%d")
            print(f"{sym:12s} {name:12s} {len(rows):3d} rows  last={d}  close={rows[-1][4]}")
        except Exception as e:
            errors.append(f"{sym} ({name}): {e}")
            print(f"!! {sym} {name}: {e}", file=sys.stderr)

    news_map = {}
    for key, q in NEWS_QUERIES:
        try:
            news_map[key] = news(q)
            print(f"news {key}: {len(news_map[key])}")
        except Exception as e:
            warnings.append(f"news {key}: {e}")
            print(f"!! news {key}: {e}", file=sys.stderr)

    data_date = (datetime.fromtimestamp(max(last_dates) / 1000, KST).strftime("%Y-%m-%d")
                 if last_dates else now.strftime("%Y-%m-%d"))

    data = {
        "meta": {
            "generated": now.isoformat(timespec="seconds"),
            "dataDate": data_date,
            "sources": {"candles": "네이버 금융 일별 시세", "fx": "Frankfurter (ECB 일별 고시)",
                        "news": "Google News 한국어 RSS"},
            "note": "실제 공개 데이터를 내려받아 페이지에 내장한 기준 데이터입니다. 실시간 시세가 아닙니다.",
            "historyDays": DATA_DAYS,
            "errors": errors or None,
            "warnings": warnings or None,
        },
        "symbols": symbols,
        "news": news_map,
    }

    js = "/* 코스피 웹 터미널 기준 데이터 — kospi/scripts/build_data.py가 생성. 실시간 시세 아님. */\n"
    js += "window.KOSPI_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"wrote {OUT} ({len(js)} bytes) · dataDate={data_date} · symbols={len(symbols)}")

    if errors:
        print(f"!! 치명적 오류 {len(errors)}건 — 이 파일을 배포하지 마세요.", file=sys.stderr)
        return 1
    if warnings:
        print(f"경고 {len(warnings)}건(뉴스) — 시세는 정상입니다.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
