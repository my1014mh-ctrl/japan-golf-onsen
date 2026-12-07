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
    sources: [
      { id: 'kb-event-main', label: 'KB국민카드 이벤트 목록', url: 'https://card.kbcard.com/CRD/DVIEW/HCAMCXEVNA0001',
        note: '이벤트 목록이 동적 로드라 본문 추출 불가 — 접근 가능 여부만 확인. 「에어비앤비」로 검색' },
    ],
  },
  {
    id: 'hyundai-airbnb',
    card: '현대카드 X BOOST',
    status: 'active',
    rate: '5%',
    summary: '에어비앤비 결제 시 5% 할인, 월 1만원 한도',
    howTo: '현대카드 X BOOST로 에어비앤비 결제',
    caveat: '연회비 3만원, 전월실적 50만원 이상 조건. 숙박비가 커도 월 1만원까지만 — 카드 보유자만 해당',
    period: null,
    applyUrl: 'https://www.airbnb.co.kr/',
    sources: [],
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
      note: '카드사 이벤트는 분기 단위로 여닫힌다. 혜택 내용은 수기 기록이고 출처 링크의 생존만 자동 확인한다.',
    },
    promos: results,
  };
  await writeFile(OUT, JSON.stringify(promos, null, 2));
  console.log('');
  console.log(`promos.json 저장 — ${results.length}개, 확인 ${checkedAt.slice(0, 10)}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
