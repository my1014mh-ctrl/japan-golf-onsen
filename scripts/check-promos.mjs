// 숙소 결제 할인(에어비앤비) 상태를 빌드·배치 시점에 확인해 data/promos.json 에 캐시한다.
// 페이지 런타임에서 외부 조회는 불가(아티팩트 CSP·CORS)하므로 여기서 구워 넣는다.
//   사용: node scripts/check-promos.mjs
import { writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const OUT = new URL('../data/promos.json', import.meta.url);
const BOOKING_CHANNEL = 'airbnb';
const CHANNEL_LABEL = '에어비앤비';

async function fetchPage(url, timeout = 25) {
  try {
    const { stdout } = await exec('curl', ['-sL', '-m', String(timeout), '-A', UA, '--compressed',
      '-w', '\\n__HTTP__%{http_code}', url], { encoding: 'buffer', maxBuffer: 32 * 1024 * 1024 });
    const buf = stdout.toString('utf8');
    const m = buf.match(/\n__HTTP__(\d{3})$/);
    return { status: m ? Number(m[1]) : 0 };
  } catch (e) {
    return { status: 0, error: e.message };
  }
}

// 혜택 내용은 수기 기록(출처 링크의 생존만 자동 확인한다).
// 카드사 이벤트 페이지는 전부 동적 로드라 본문 추출이 불가하다.
// 종료 확인: 신한카드 에어비앤비 행사는 2026-09-17~10-31로 종료됨 (2026-12-09 확인)
const PROMOS = [
  {
    id: 'kb-airbnb',
    card: 'KB국민카드',
    status: 'active',
    rate: '최대 10% 페이백',
    summary: '「감성숙소 예약 에어비앤비, 최대 10% 페이백」 — 행사 응모 후 KB국민 비자 신용·체크카드(기업·비씨 제외)로 에어비앤비에서 $100 이상 결제하면 KB페이 외화머니 $10 지급',
    howTo: 'KB국민카드 이벤트 페이지에서 응모 → 에어비앤비에서 KB국민 비자 카드로 $100 이상 결제 → KB페이 외화머니로 지급',
    caveat: '사전 응모 필수. $100 이상 1회 결제에 $10 고정 지급이라 금액이 커도 페이백은 그대로 — 결제를 쪼개면 불리하다. 숙박일이 아니라 결제일이 행사 기간 안이어야 한다',
    period: '2026-12-31까지',
    applyUrl: 'https://www.airbnb.co.kr/',
    eventUrl: 'https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?mainCC=a',
    eventLabel: 'KB 진행중 이벤트 — 「에어비앤비」 검색',
    sources: [
      { id: 'kb-event-list', label: 'KB 진행중 이벤트 목록', url: 'https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?mainCC=a',
        note: '에어비앤비 이벤트가 표시되는 페이지. 이벤트 상세 URL은 행사마다 번호가 바뀌고 만료 페이지가 남아 있어 목록에서 찾는 편이 안전하다' },
      { id: 'kb-mobile', label: 'KB 모바일 이벤트', url: 'https://m.kbcard.com/',
        note: '앱·모바일웹에서 「에어비앤비」 검색 후 응모' },
    ],
  },
  {
    id: 'kb-winter',
    card: 'KB국민카드 (겨울 패키지)',
    status: 'active',
    rate: '숙소·항공 최대 14만원',
    summary: '겨울방학 해외여행 패키지 — 해외호텔·에어비앤비 숙소 예약 할인에 항공까지 묶어 최대 14만원 혜택. 에어비앤비 숙소 예약은 최대 10% 할인 축으로 안내',
    howTo: 'KB국민카드 이벤트 페이지에서 겨울 여행 프로모션 응모 — 숙소·항공 각 행사 조건이 따로 있다',
    caveat: '행사별 응모·결제 조건이 다르므로 에어비앤비 페이백과 중복 적용되는지 확인 필요',
    period: '겨울 시즌 (종료일 이벤트 페이지 확인)',
    applyUrl: 'https://www.airbnb.co.kr/',
    eventUrl: 'https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?mainCC=a',
    eventLabel: 'KB 진행중 이벤트 — 「겨울」·「해외호텔」 검색',
    sources: [
      { id: 'kb-winter-list', label: 'KB 진행중 이벤트 목록', url: 'https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?mainCC=a',
        note: '숙소·항공 행사가 각각 별도 응모라 목록에서 둘 다 확인할 것' },
    ],
  },
  {
    id: 'hyundai-hotel',
    card: '현대카드 (해외호텔)',
    status: 'active',
    rate: '10%',
    summary: '전 세계 호텔 10% 할인 — 2026-12-31까지 예약하고 2027-03-31까지 투숙하는 조건. 투숙 기간이 이번 여행(2027-03-05~08)과 맞는다',
    howTo: '현대카드 해외호텔 제휴 채널에서 예약',
    caveat: '⚠ 대상이 「호텔」이라 에어비앤비 적용 여부가 불확실 — 숙소를 에어비앤비로 잡았으므로 확인 필요. 예약 기한이 12/31이다',
    period: '예약 2026-12-31까지 · 투숙 2027-03-31까지',
    applyUrl: 'https://www.hyundaicard.com/',
    eventUrl: 'https://www.hyundaicard.com/',
    eventLabel: '현대카드 — 이벤트 메뉴에서 「호텔」 검색',
    sources: [
      { id: 'hyundai-main', label: '현대카드 홈', url: 'https://www.hyundaicard.com/',
        note: '이벤트 상세가 동적 로드라 직접 링크를 특정하지 못했다. 이벤트 메뉴에서 「해외호텔」 확인 또는 고객센터 1577-6000' },
    ],
  },
  {
    id: 'hyundai-airbnb',
    card: '현대카드 X BOOST',
    status: 'active',
    rate: '5%',
    summary: '에어비앤비 결제 시 5% 할인, 월 1만원 한도',
    howTo: '현대카드 X BOOST로 에어비앤비 결제 — 해외 가맹점 분류로 5% 할인',
    caveat: '연회비 3만원, 전월실적 50만원 이상 조건. 숙박비가 커도 월 1만원까지만 — 카드 보유자만 해당',
    period: null,
    applyUrl: 'https://www.airbnb.co.kr/',
    eventUrl: 'https://www.hyundaicard.com/',
    eventLabel: '현대카드 — X BOOST 혜택 확인',
    sources: [
      { id: 'hyundai-boost', label: '현대카드 홈', url: 'https://www.hyundaicard.com/',
        note: '상품 혜택이라 이벤트가 아니다 — 카드 보유·실적 조건 확인' },
    ],
  },
];

async function main() {
  const checkedAt = new Date().toISOString();
  const results = [];
  for (const p of PROMOS) {
    const srcs = [];
    for (const s of p.sources) {
      const { status, error } = await fetchPage(s.url);
      srcs.push({ ...s, status, ok: status === 200, ...(error ? { error } : {}) });
    }
    results.push({ ...p, sources: srcs });
    console.log(`[${p.status === 'active' ? '진행' : '종료'}] ${p.card} × ${CHANNEL_LABEL} — ${p.rate}`);
    for (const s of srcs) console.log(`   ${s.ok ? '✓' : '✗'} ${s.label} HTTP ${s.status}`);
  }

  const promos = {
    meta: {
      checkedAt,
      bookingChannel: BOOKING_CHANNEL,
      bookingChannelLabel: CHANNEL_LABEL,
      staleAfterDays: 30,
      description: '숙소 결제 할인 상태. 페이지 런타임에서는 외부 조회가 불가하므로 빌드·배치 시점에 확인해 구워 넣는다.',
      note: '카드사 이벤트는 분기 단위로 여닫힌다. 혜택 내용은 수기 기록이고 출처 링크의 생존만 자동 확인한다. 신한카드 에어비앤비 행사는 2026-10-31로 종료, 삼성카드는 해당 행사 미확인.',
      actionNote: 'KB 에어비앤비 페이백이 2026-12-31 마감이고 숙소 무료 취소는 2027-02-28까지다 — 12월 안에 결제하면 페이백 대상이면서 취소 여지도 남는다.',
    },
    promos: results,
  };
  await writeFile(OUT, JSON.stringify(promos, null, 2));
  console.log('');
  console.log(`promos.json 저장 — ${results.length}개, 확인 ${checkedAt.slice(0, 10)}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
