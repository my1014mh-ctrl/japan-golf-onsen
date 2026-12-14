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
// 숙박비 기준 실제 할인액 비교용 (에어비앤비 A2 유닛 3박 총액)
const STAY_KRW = 263593;
const USD_KRW = 1450;

// 종료 확인(2026-12-09): 신한 에어비앤비 2026-10-31 종료 /
// 카카오페이 일본 12% 전용 페이지 404 / 롯데·하나·우리·BC·토스·비자·마스터 전용 행사 미확인
const PROMOS = [
  {
    id: 'kb-airbnb',
    card: 'KB국민카드',
    status: 'active',
    rate: '최대 10% 페이백',
    summary: '「감성숙소 예약 에어비앤비, 최대 10% 페이백」 — 행사 응모 후 KB국민 비자 신용·체크카드(기업·비씨 제외)로 에어비앤비에서 $100 이상 결제하면 KB페이 외화머니 $10 지급',
    howTo: 'KB국민카드 이벤트 페이지에서 응모 → 에어비앤비에서 KB국민 비자 카드로 $100 이상 결제 → KB페이 외화머니로 지급',
    caveat: '사전 응모 필수(이벤트 페이지에 「응모하기」 버튼). $100 이상 1회 결제에 $10 고정 지급이라 금액이 커도 페이백은 그대로 — 결제를 쪼개면 불리하다. 숙박일이 아니라 결제일 기준이고, 승인만으로는 부족하며 「정상 매입」되어야 반영된다 — 12/31 직전 결제는 매입이 늦어질 수 있으니 여유를 둘 것. 가맹점명 AIRBNB 승인 건만 대상',
    period: '2026-12-31까지',
    applyUrl: 'https://www.airbnb.co.kr/',
    eventUrl: 'https://m.kbcard.com/BON/DVIEW/MBBMCXHIABNC0026?evntSerno=287479',
    eventLabel: '「감성숙소 예약 에어비앤비 최대 10% 페이백」 응모',
    sources: [
      { id: 'kb-event-detail', label: '이벤트 상세 (응모)', url: 'https://m.kbcard.com/BON/DVIEW/MBBMCXHIABNC0026?evntSerno=287479',
        note: '2026-12-14 확인 — 「응모하기」 버튼이 있는 현재 행사 페이지. 행사가 바뀌면 serno도 바뀐다' },
      { id: 'kb-event-list', label: 'KB 진행중 이벤트 목록', url: 'https://card.kbcard.com/BON/DVIEW/HBBMCXCRVNEC0001?mainCC=a',
        note: '상세 URL이 만료되면 여기서 「에어비앤비」로 다시 찾는다' },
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
    id: 'samsung-taptap',
    card: '삼성 taptap DIGITAL',
    status: 'active',
    rate: '5%',
    summary: '에어비앤비 온라인 간편결제 5% 할인 — 전월실적 30만원, 최대 2만원',
    howTo: '삼성 taptap DIGITAL 카드로 에어비앤비 온라인 간편결제',
    caveat: '카드 상품 혜택이라 이벤트 응모는 없다. 전월실적 30만원 조건. KB 페이백과는 결제 카드가 달라 중복 불가 — 하나를 택해야 한다',
    period: null,
    kind: 'product',
    discountKrw: Math.min(Math.round(STAY_KRW * 0.05), 20000),
    applyUrl: 'https://www.airbnb.co.kr/',
    eventUrl: 'https://www.samsungcard.com/',
    eventLabel: '삼성카드 — taptap DIGITAL 혜택 확인',
    sources: [
      { id: 'samsung-main', label: '삼성카드 홈', url: 'https://www.samsungcard.com/',
        note: '상품 혜택이므로 카드 보유·실적 조건 확인' },
    ],
  },
  {
    id: 'kakaopay-japan',
    card: '카카오페이 (일본 전용)',
    status: 'ended',
    rate: '일본 숙소 최대 12%',
    summary: '에어비앤비 × 카카오페이 × 대한항공 일본편 공동 프로모션 — 10만원 이상 결제 시 일본 숙소 최대 12%(상한 2만5천원), 일본 외 최대 10%(상한 2만원). 대한항공 항공권까지 카카오페이로 결제하면 카카오페이포인트 2천원 추가',
    howTo: '전용 페이지에서 예약하고 카카오페이로 결제',
    caveat: '⚠ 종료 — 숙박 기간이 2026-09-30까지였고 전용 페이지(airbnb.com/e/kakaopay_allpass)가 현재 404다. 2026년 7월 첫 시행이라 2027년에 반복될 가능성이 있어 재개를 감시한다. 재개되면 상한 2만5천원으로 현재 선택지 중 가장 크다',
    period: '숙박 2026-09-30까지 (종료)',
    discountKrw: 25000,
    applyUrl: 'https://www.airbnb.co.kr/',
    eventUrl: 'https://www.airbnb.com/e/kakaopay_allpass',
    eventLabel: '카카오페이 전용 페이지 (재개 시 열림)',
    watchUrl: 'https://www.airbnb.com/e/kakaopay_allpass',
    sources: [
      { id: 'kakao-page', label: '전용 페이지 (현재 404)', url: 'https://www.airbnb.com/e/kakaopay_allpass',
        note: '이 페이지가 200으로 돌아오면 프로모션 재개 신호다 — 배치가 매주 확인한다' },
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
    const disc = p.discountKrw ?? (p.id === 'kb-airbnb' ? Math.round(10 * USD_KRW)
      : p.id === 'hyundai-airbnb' ? 10000
      : p.id === 'hyundai-hotel' ? Math.round(STAY_KRW * 0.10) : null);
    results.push({ ...p, discountKrw: disc, sources: srcs });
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
      stayKrw: STAY_KRW,
      compareNote: `할인액은 숙박비 ${STAY_KRW.toLocaleString()}원(A2 3박) 기준 추정. 카드별 결제 수단이 달라 대부분 중복되지 않으므로 하나를 택해야 한다.`,
      notFound: ['신한카드 — 에어비앤비 행사 2026-10-31 종료', '롯데·하나·우리·BC카드 — 에어비앤비 전용 행사 미확인(트립닷컴 등 타 OTA는 있음)', '토스·비자·마스터카드 — 전용 프로모션 미확인'],
    },
    promos: results,
  };
  await writeFile(OUT, JSON.stringify(promos, null, 2));
  console.log('');
  console.log(`promos.json 저장 — ${results.length}개, 확인 ${checkedAt.slice(0, 10)}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
