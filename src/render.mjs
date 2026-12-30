const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CONFIDENCE_LABEL = {
  verified: '시간표 확인됨',
  official: '공식 스케줄',
  high: '추정(신뢰 높음)',
  medium: '추정(변동 가능)',
  low: '추정(확인 필요)',
  unknown: '미상',
};



const TWOSOME = {
  'all-days': { label: '전일 2인', cls: 'ok2' },
  weekday: { label: '평일 2인', cls: 'ok' },
  available: { label: '2인 플랜 있음', cls: 'maybe' },
  unknown: { label: '확인 필요', cls: 'unk' },
};

function bookingLinks(c) {
  const b = c.booking ?? {};
  const out = [];
  if (b.gora) out.push(`<a class="bk gora" href="${esc(b.gora.calendar ?? b.gora.url)}" target="_blank" rel="noopener" title="${esc(b.gora.name)}">GORA</a>`);
  if (b.jalan) out.push(`<a class="bk jalan" href="${esc(b.jalan.url)}" target="_blank" rel="noopener" title="${esc(b.jalan.name)}">자란넷</a>`);
  if (!out.length) {
    const f = b.fallback;
    out.push(f
      ? `<span class="bk none">미게재 <a href="${esc(f.gora)}" target="_blank" rel="noopener">GORA 목록</a></span>`
      : '<span class="bk none">예약사이트 미확인</span>');
  }
  return out.join('');
}

function courseModal(analysis) {
  const groups = analysis.airports
    .filter((a) => a.courses?.counts.inRadius > 0)
    .map((a) => {
      const rows = a.courses.inRadius.map((c) => {
        const t = TWOSOME[c.twosome] ?? TWOSOME.unknown;
        const remarks = [c.pedigree, c.greenFee, c.noSurcharge ? '2사무 할증 없음' : null]
          .filter(Boolean).join(' · ');
        return `<tr class="${c.twosomeUsable ? 'usable' : 'nope'}" data-usable="${c.twosomeUsable ? 1 : 0}" data-bookable="${c.bookable ? 1 : 0}" data-prestige="${c.prestige ? 1 : 0}">
          <td class="cname"><strong>${esc(c.ko)}</strong>${c.prestige ? '<span class="pres">명문</span>' : ''}<span class="ja">${esc(c.ja)}</span></td>
          <td class="cdist">${c.distanceKm}km<span class="muted"> / ${c.driveMin}분</span></td>
          <td class="cts"><span class="tsome ${t.cls}">${esc(t.label)}</span>${c.twosomeWeekend === true ? '<span class="wkend">일요일 OK</span>' : c.twosomeWeekend === false ? '<span class="wkno">일요일 불가</span>' : ''}${c.noSurcharge ? '<span class="nosur">할증 없음</span>' : ''}</td>
          <td class="cbk">${bookingLinks(c)}</td>
          <td class="crem">${esc(remarks || '—')}${c.twosomeNote ? `<span class="tnote">${esc(c.twosomeNote)}</span>` : ''}</td>
        </tr>`;
      }).join('\n');

      return `<tbody class="apgroup" data-usable="${a.courses.counts.twosomeUsable > 0 ? 1 : 0}">
        <tr class="aphead">
          <th colspan="5">
            <span class="apcode">${esc(a.iata)}</span>
            <span class="apcity">${esc(a.city)}</span>
            <span class="apmeta">도착 ${esc(a.earliestArrival ?? '—')} · 목 티업 ${esc(a.arrivalRound.teeOff ?? '—')} · 온천 ${esc(a.onsen.nearest ? `${a.onsen.nearest.name} ${a.onsen.nearest.transitMin}분` : '—')}</span>
            <span class="apcount${a.courses.counts.twosomeUsable ? ' on' : ''}">2인 ${a.courses.counts.twosomeUsable}/${a.courses.counts.inRadius}곳</span>
          </th>
        </tr>
        ${rows}
      </tbody>`;
    }).join('\n');

  const usableTotal = analysis.airports.reduce((n, a) => n + (a.courses?.counts.twosomeUsable ?? 0), 0);
  const inTotal = analysis.airports.reduce((n, a) => n + (a.courses?.counts.inRadius ?? 0), 0);
  const bookableTotal = analysis.airports.reduce((n, a) => n + (a.courses?.counts.bookable ?? 0), 0);

  return `<dialog id="coursemodal" aria-labelledby="cmtitle">
  <div class="mhead">
    <div>
      <h2 id="cmtitle">2인 플레이 가능 골프장</h2>
      <p>공항 반경 ${analysis.trip.courseRadiusKm ?? 50}km 이내 · 전체 ${inTotal}곳 중 <strong>${usableTotal}곳</strong> 2인 플레이 · <strong>${bookableTotal}곳</strong> 楽天GORA/じゃらん 게재</p>
    </div>
    <div class="mactions">
      <label class="toggle"><input type="checkbox" id="mfilter" checked>2인 가능만</label>
      <label class="toggle"><input type="checkbox" id="mbook">예약 가능만</label>
      <label class="toggle"><input type="checkbox" id="mpres">명문만</label>
      <button type="button" class="mclose" aria-label="닫기">닫기</button>
    </div>
  </div>
  <div class="mbody">
    <table class="mtable">
      <thead><tr><th>골프장</th><th>거리</th><th>2인 플레이</th><th>예약</th><th>비고</th></tr></thead>
      ${groups}
    </table>
    <p class="mnote">예약 링크는 <strong>楽天GORA</strong>(예약 캘린더로 직결)와 <strong>じゃらんゴルフ</strong> 코스 페이지입니다. 두 사이트 모두 미게재인 코스는 회원제 명문이거나 다른 경로(PGM·아코디아 공식, GDO)로만 예약되는 경우입니다. 목·금 플레이 기준이라 <strong>평일 2사무 보증</strong> 플랜이 모두 유효합니다. 2사무 할증은 1인당 500~2,200엔 수준이고 할증 없는 플랜은 평일 한정이 많습니다. 플랜은 날짜 단위로 바뀌니 예약 시점에 각 공항 카드의 GDO 링크로 확인하세요.</p>
  </div>
</dialog>`;
}

const KIND = {
  sight: { label: '관광', cls: 'k-sight' },
  shop: { label: '쇼핑', cls: 'k-shop' },
  meal: { label: '식사', cls: 'k-meal' },
  move: { label: '이동', cls: 'k-move' },
  golf: { label: '골프', cls: 'k-golf' },
  onsen: { label: '온천', cls: 'k-onsen' },
};

function promoPanel(promos) {
  if (!promos?.promos?.length) return '';
  const checked = promos.meta.checkedAt;
  const days = Math.floor((Date.now() - new Date(checked)) / 86400000);
  const stale = days > (promos.meta.staleAfterDays ?? 30);
  const channel = promos.meta.bookingChannelLabel ?? '';

  const card = (p) => {
    const active = p.status === 'active';
    const SB = { active: ['진행 중', 'on'], ended: ['종료', ''], reported: ['보고됨 · 미검증', 'rep'], 'not-applicable': ['에어비앤비 대상 아님', ''] };
    const [blabel, bcls] = SB[p.status] ?? ['확인 필요', ''];
    const PS = { primary: '기간 근거: 이벤트 페이지 본문', reported: '기간 근거: 보도·검색 (1차 출처 미확보)', unknown: '상시 혜택 — 종료일 없음' };
    return `<div class="pcard${active ? ' on' : p.status === 'reported' ? ' rep' : ' off'}">
      <div class="pctop">
        <strong>${esc(p.card)}</strong>
        <span class="pcbadge${bcls ? ' ' + bcls : ''}">${esc(blabel)}</span>
      </div>
      ${p.periodSource ? `<p class="pcev">${esc(PS[p.periodSource] ?? '')}${p.periodNote ? ` — ${esc(p.periodNote)}` : ''}</p>` : ''}
      <div class="pcrate">
        <span class="pcnum">${esc(p.rate ?? '—')}</span>
        ${p.discountKrw ? `<span class="pckrw">≈ ${p.discountKrw.toLocaleString()}원</span>` : ''}
      </div>
      ${p.period ? `<div class="pcline"><span class="k">기간</span>${esc(p.period)}</div>` : ''}
      ${p.summary ? `<p class="pcsum">${esc(p.summary)}</p>` : ''}
      <div class="pcline"><span class="k">받는 법</span>${esc(p.howTo ?? '')}</div>
      ${p.caveat ? `<p class="pcwarn">${esc(p.caveat)}</p>` : ''}
      <div class="pclinks">
        ${p.eventUrl ? `<a class="cta evt" href="${esc(p.eventUrl)}" target="_blank" rel="noopener">${esc(p.eventLabel ?? '이벤트 페이지')} →</a>` : ''}
        <a class="cta sub" href="${esc(p.applyUrl)}" target="_blank" rel="noopener">${esc(channel)} 열기 →</a>
      </div>
      ${(p.sources ?? []).length ? `<div class="pcsrc">${(p.sources ?? []).map((x) => `<a class="plink${x.ok ? '' : ' dead'}" href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.note ?? '')}">${esc(x.label)}${x.ok ? '' : ` (HTTP ${x.status})`}</a>`).join('')}</div>` : ''}
    </div>`;
  };

  return `<section class="promo${stale ? ' stale' : ''}">
  <div class="phead">
    <div>
      <span class="pkicker">숙소 결제 할인</span>
      <h3>${esc(channel)} 예약 기준</h3>
    </div>
    <div class="pcheck">
      <span class="pdate">확인 ${esc(checked.slice(0, 10))}</span>
      <span class="pago${stale ? ' warn' : ''}">${days === 0 ? '오늘' : `${days}일 전`}</span>
    </div>
  </div>
  <div class="pgrid">${[...promos.promos].sort((a, b) => ({ active: 0, reported: 1, ended: 2, 'not-applicable': 3 }[a.status] ?? 4) - ({ active: 0, reported: 1, ended: 2, 'not-applicable': 3 }[b.status] ?? 4) || (b.discountKrw ?? 0) - (a.discountKrw ?? 0)).map(card).join('')}</div>
  ${promos.meta.compareNote ? `<p class="pnote">${esc(promos.meta.compareNote)}</p>` : ''}
  ${(promos.meta.notFound ?? []).length ? `<div class="pnf"><span class="k">확인했으나 해당 없음</span><ul>${promos.meta.notFound.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  ${stale ? `<p class="pstale">⚠ 확인한 지 ${days}일 지났습니다. 카드사 이벤트는 분기 단위로 바뀌니 결제 전 직접 확인하세요.</p>`
    : `<p class="pnote">${esc(promos.meta.note ?? '')} 주간 배치가 월요일마다 링크 생존을 재확인합니다.</p>`}
  ${promos.meta.actionNote ? `<p class="paction">${esc(promos.meta.actionNote)}</p>` : ''}
</section>`;
}

function itineraryPanel(it) {
  if (!it?.decided) return '';
  const d = it.decided;
  const day = (x) => {
    if (x.status !== 'detailed') {
      return `<div class="dcard outline">
        <div class="dhead"><span class="dname">${esc(x.name)}</span><span class="dlabel">${esc(x.label)}</span><span class="dtag">개요</span></div>
        <p class="dsum">${esc(x.summary)}</p>
      </div>`;
    }
    const blocks = (x.blocks ?? []).map((b) => {
      const k = KIND[b.kind] ?? KIND.move;
      const meta = [
        b.duration ? `소요 ${esc(b.duration)}` : null,
        b.hours ? `운영 ${esc(b.hours)}` : null,
        b.cost ? `요금 ${esc(b.cost)}` : null,
      ].filter(Boolean).map((m) => `<span class="bmeta">${m}</span>`).join('');
      return `<li class="tblock ${k.cls}${b.decision ? ' needs' : ''}">
        <div class="btime"><span>${esc(b.start)}</span><span class="bend">${esc(b.end)}</span></div>
        <div class="bbody">
          <div class="btitle"><span class="bkind">${esc(k.label)}</span><strong>${esc(b.title)}</strong>${b.placeJa ? `<span class="bja">${esc(b.placeJa)}</span>` : ''}</div>
          ${b.detail ? `<p class="bdetail">${esc(b.detail)}</p>` : ''}
          ${meta ? `<div class="bmetas">${meta}</div>` : ''}
          ${b.tip ? `<p class="btip">${esc(b.tip)}</p>` : ''}
        </div>
      </li>`;
    }).join('\n');

    const alts = (x.alternatives ?? []).map((a) => `<div class="alt">
      <strong>${esc(a.title)}</strong>${a.placeJa ? `<span class="bja">${esc(a.placeJa)}</span>` : ''}
      ${a.when ? `<span class="altwhen">${esc(a.when)}</span>` : ''}
      <p>${esc(a.detail)}</p>
    </div>`).join('');

    const decs = (x.decisions ?? []).map((t) => `<li>${esc(t)}</li>`).join('');

    return `<div class="dcard">
      <div class="dhead"><span class="dname on">${esc(x.name)}</span><span class="dlabel">${esc(x.label)}</span><span class="dtag done">상세</span></div>
      <p class="dsum">${esc(x.summary)}</p>
      ${x.lodging ? `<p class="dlodging"><span>숙박</span>${esc(x.lodging)}</p>` : ''}
      <ol class="timeline">${blocks}</ol>
      ${x.dow === 7 && it.sundayOptions ? (() => {
        const W = { ok: { t: '주말 2사무 확인', c: 'w-ok' }, 'ok-nosurcharge': { t: '주말 2사무 · 할증 없음', c: 'w-ok' },
          'ok-guaranteed': { t: '3/7 2사무 보증', c: 'w-ok' }, 'online-3b-only': { t: '3/7 온라인 3인 이상', c: 'w-no' },
          likely: { t: '2사무 가능 확인', c: 'w-mid' }, unknown: { t: '주말 미확인', c: 'w-unk' }, no: { t: '주말 2사무 불가', c: 'w-no' } };
        const EVL = { 'verified-date': '3/7 플랜 확인', 'verified-limited': '3/7 오후만 2인', 'verified-none': '3/7 2인 불가 확인',
          'window-closed': '3/7 예약 접수 전', 'official-fee': '공식 요금표', reported: '보고됨·미재현', unknown: '미확인' };
        const o = it.sundayOptions;
        return `<div class="sopts">
          <h4>일요일 코스 대안 — 시내 ${o.criteria?.maxFromCityMin ?? 70}분 이내</h4>
          <p class="snote">${esc(o.note)}</p>
          ${o.criteria ? `<p class="snote">조건: 시내 ${o.criteria.maxFromCityMin}분 이내 · 제외 ${(o.criteria.excludeCourses ?? []).join(' / ')}</p>` : ''}
          ${o.evidenceNote ? `<p class="snote warn">${esc(o.evidenceNote)}</p>` : ''}
          ${o.method ? `<details class="smethod"><summary>확인 방법 — 직접 재현하려면</summary><p>${esc(o.method.how)}</p><p>${esc(o.method.verify)}</p><p>${esc(o.method.field)}</p></details>` : ''}
          ${(o.chosenReason ?? []).length ? `<div class="schosen"><span class="k">선택 이유</span><ul>${o.chosenReason.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
          <table class="stable"><tbody>
${(() => { const rank = { 'verified-date': 0, 'verified-limited': 1, reported: 2, 'official-fee': 2, 'window-closed': 3, 'verified-none': 4, unknown: 3 };
          return [...o.options].sort((a, b) => (rank[a.evidence] ?? 5) - (rank[b.evidence] ?? 5) || a.fromCityMin - b.fromCityMin); })().map((x2) => {
          const w = W[x2.weekend] ?? W.unknown;
          return `            <tr class="${x2.prev ? 'cur' : ''}${x2.chosen ? ' rec' : ''}${x2.onsenPick ? ' ons' : ''}${x2.weekend === 'no' ? ' bad' : ''}">
              <td class="sname"><strong>${esc(x2.name)}</strong>${x2.chosen ? '<span class="srec">확정</span>' : ''}${x2.prev ? '<span class="scur">직전 예약</span>' : ''}${x2.onsenPick ? '<span class="sons">온천 보유</span>' : ''}${x2.new ? '<span class="snew">신규</span>' : ''}<span class="ja">${esc(x2.ja)}</span>${x2.place ? `<span class="ja">${esc(x2.place)}${x2.tel ? ` · ${esc(x2.tel)}` : ''}</span>` : ''}</td>
              <td class="sdist">시내 ${x2.fromCityMin}분</td>
              <td><span class="wtag ${w.c}">${esc(w.t)}</span>${x2.evidence ? `<span class="sev sev-${esc(x2.evidence)}">${esc(EVL[x2.evidence] ?? '미확인')}</span>` : ''}</td>
              <td class="sfee">${esc(x2.fee)}</td>
              <td class="slink">${[['자란넷', x2.jalan], ['GORA', x2.gora], ['GDO', x2.gdo]].filter(([, u]) => u).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('')}</td>
            </tr>
            <tr class="srow2${x2.prev ? ' cur' : ''}"><td colspan="5">${x2.onsen ? `<span class="sonsen">♨ ${esc(x2.onsen)}</span>` : ''}${esc(x2.note)}${x2.note2 ? `<span class="snote2">${esc(x2.note2)}</span>` : ''}${x2.evidenceNote ? `<span class="sevnote">근거 — ${esc(x2.evidenceNote)}</span>` : ''}</td></tr>`;
        }).join('\n')}
          </tbody></table>
          ${(o.excluded ?? []).map((e) => `<p class="snote warn">제외 — ${esc(e.name)}: ${esc(e.reason)}</p>`).join('')}
        </div>` })() : ''}
      ${alts ? `<div class="altbox"><h4>대안 · 추가 선택지</h4>${alts}</div>` : ''}
      ${decs ? `<div class="decbox"><h4>정해야 할 것</h4><ul>${decs}</ul></div>` : ''}
    </div>`;
  };

  return `<section class="vpanel on" id="v-ITIN" data-vid="ITIN">
  <div class="decided">
    <div class="dtop">
      <div>
        <span class="dkicker">확정</span>
        <h2>${esc(d.city)} <span class="iata">${esc(d.iata)}</span> · ${esc(d.variantLabel)} 3박 4일</h2>
      </div>
      <div class="dflights">
        <div><span class="k">출발</span><strong>${esc(d.outbound.flightNo)}</strong> 인천 ${esc(d.outbound.dep)} → ${esc(d.outbound.arr)} <span class="muted">${esc(d.outbound.days)}</span></div>
        <div><span class="k">귀국</span><strong>${esc(d.inbound.flightNo)}</strong> 구마모토 ${esc(d.inbound.dep)} → ${esc(d.inbound.arr)} <span class="muted">${esc(d.inbound.days)}</span></div>
      </div>
    </div>
    ${d.courses ? `<div class="dcourses">${d.courses.map((c) => `<div class="dcourse">
      <span class="dcday">${esc(c.day)}</span>
      <div><strong>${esc(c.name)}</strong><span class="bja">${esc(c.ja)}</span>
      <span class="muted">${esc(c.place)} · 공항 ${esc(c.fromAirport)}</span>
      ${c.greenFee ? `<span class="dcfee">${esc(c.greenFee)}</span>` : ''}
      ${c.twosome ? `<span class="dctwo">${esc(c.twosome)}</span>` : ''}
      ${c.onsen ? `<span class="dcons">♨ ${esc(c.onsen)}</span>` : ''}
      ${c.playStyle ? `<span class="muted">${esc(c.playStyle)}</span>` : ''}
      ${c.cancelPolicy ? `<span class="muted">${esc(c.cancelPolicy)}</span>` : ''}</div>
      <span class="dcteewrap"><span class="dctee">${esc(c.tee)}</span>${c.status ? `<span class="dcstat${c.status === '확정' ? ' ok' : ' pending'}">${esc(c.status)}</span>` : ''}</span>
    </div>`).join('')}</div>${d.courseNote ? `<p class="dbase"><span class="k">코스</span>${esc(d.courseNote)}</p>` : ''}${d.sunsetNote ? `<p class="dbase warn"><span class="k">일몰</span>${esc(d.sunsetNote)}</p>` : ''}${d.courseCheckedAt ? `<p class="dbase"><span class="k">확인</span>${esc(d.courseCheckedAt)} 기준 공개 플랜. 2027년 3월 춘계 요금은 미공개 — 예약 캘린더가 열리면 재확인</p>` : ''}` : ''}
    <div class="dactions"><button type="button" class="cta openmodal">2인 플레이 골프장 한눈에 보기 →</button></div>
    ${d.base ? `<p class="dbase"><span class="k">숙소</span>${esc(d.base)}</p>` : ''}
    ${d.lodging ? `<div class="dlodge">${d.lodging.map((l) => `<div class="lodge">
      <span class="lnight">${esc(l.night)}</span>
      <div><strong>${esc(l.place)}</strong><span class="ltype">${esc(l.type)}</span>
      <span class="muted">${esc(l.why)}</span>${l.note ? `<span class="muted">${esc(l.note)}</span>` : ''}</div>
    </div>`).join('')}</div>` : ''}

    ${d.cityStayType ? `<p class="dbase"><span class="k">시내</span>${esc(d.cityStayType)}</p>` : ''}
    ${d.meals ? `<div class="dmeals"><span class="k">저녁</span>${d.meals.map((m) => `<div class="meal">
      <span class="mday">${esc(m.day)}</span>
      <div><strong>${esc(m.plan)}</strong><span class="muted">${esc(m.detail)}</span></div>
    </div>`).join('')}</div>` : ''}
    ${it.lodgingNote ? `<p class="dbase"><span class="k">확인</span>${esc(it.lodgingNote)}</p>` : ''}
    ${d.rentalCar ? `<p class="dbase"><span class="k">렌터카</span>${esc(d.rentalCar)}</p>` : ''}
    ${d.airbnb ? (() => { const a = d.airbnb; return `<div class="abnb">
      <div class="abtop"><strong>${esc(a.title)}</strong><a class="plink" href="${esc(a.url)}" target="_blank" rel="noopener">리스팅 →</a></div>
      <p class="abarea">${esc(a.area)} · ${esc(a.type)}</p>
      <div class="abunits">${(a.units ?? []).map((u) => `<span class="abunit"><b>${esc(u.name)}</b> ${esc(u.cap)} · ${esc(u.size)} · ${esc(u.price)}</span>`).join('')}</div>
      <p class="abnote"><span class="k">도보</span>${esc(a.walk)}</p>
      ${a.kitchen ? `<p class="abnote ok"><span class="k">주방</span>${esc(a.kitchen)}</p>` : ''}
      <p class="abnote warn"><span class="k">주차</span>${esc(a.parking)}</p>
      <p class="abnote warn"><span class="k">체크인</span>${esc(a.checkIn)}</p>
      <p class="abnote warn"><span class="k">법적</span>${esc(a.legal)}</p>
      <p class="abnote"><span class="k">취소</span>${esc(a.cancel)}</p>
      <p class="abnote"><span class="k">호스트</span>${esc(a.host)}</p>
      <p class="abnote"><span class="k">유의</span>${esc(a.caution)}</p>
      ${(a.unconfirmed ?? []).length ? `<div class="abunconf"><span class="k">미확인 — 호스트 확인 필요</span><ul>${a.unconfirmed.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    </div>` })() : ''}
    ${d.dates ? `<p class="dbase"><span class="k">날짜</span><strong>${esc(d.dates.depart)} ~ ${esc(d.dates.return)}</strong> (${esc(d.dates.status)}) · ${esc(d.dates.note)}</p>` : ''}
    <div class="dates">
      ${(d.dateOptions ?? []).map((o) => {
        const bad = o.tag.includes('비권장');
        const good = o.tag.includes('권장') && !bad;
        return `<div class="dateopt${o.chosen ? ' chosen' : ''}${good && !o.chosen ? ' good' : ''}${bad ? ' bad' : ''}">
          <strong>${esc(o.depart.slice(5).replace('-', '/'))} → ${esc(o.return.slice(5).replace('-', '/'))}</strong>
          <span class="satday">토 ${esc(o.saturday.slice(5).replace('-', '/'))}</span>
          <span class="datetag">${o.chosen ? '예약 확정' : esc(o.tag)}</span>
        </div>`;
      }).join('')}
    </div>
  </div>
  ${(it.lodgingOptions ?? []).length ? `<div class="lopts">
    <h4>숙소 배치 비교 — 4일 총 운전시간</h4>
    <div class="loptgrid">
${it.lodgingOptions.map((o) => `      <div class="lopt${o.chosen ? ' on' : ''}">
        <div class="lohead"><strong>${esc(o.label)}</strong><span class="lodrive">${Math.floor(o.driveMin / 60)}시간 ${o.driveMin % 60}분</span></div>
        ${o.chosen ? '<span class="lobadge">선택</span>' : ''}
        <ul class="lopros">${(o.pros ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <ul class="locons">${(o.cons ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>`).join('\n')}
    </div>
  </div>` : ''}
  <div class="dgrid">
${(it.days ?? []).map(day).join('\n')}
  </div>
  <p class="note src">※ 운영시간·요금은 ${esc(it.meta?.updated ?? '')} 기준 공개 정보입니다. 2027년 3월 방문 전 재확인하세요.</p>
</section>`;
}



const SEV_LBL = { 'verified-date': '날짜 확인', booked: '예약 완료', 'window-closed': '예약 접수 전', reported: '보고됨', unknown: '미확인' };

function satTuePanel(t) {
  if (!t) return '';
  const f = t.flights ?? {};
  const rounds = (t.rounds ?? []).map((r) => `
    <tr class="tcourse ${r.evidence === 'booked' ? 'ok' : ''}">
      <td class="tday"><strong>${esc(r.day)}</strong><span class="ja">${esc(r.date.slice(5))}</span><span class="ja">${esc(r.kind)}</span></td>
      <td class="tname"><strong>${esc(r.name)}</strong><span class="ja">${esc(r.ja)}</span>
        <span class="tped">${esc(r.plan)}</span></td>
      <td class="ttee"><strong>${esc(r.total)}</strong><span class="ja">공항 ${esc(r.fromAirport)}</span>
        <span class="sev sev-${esc(r.evidence)}">${esc(SEV_LBL[r.evidence] ?? '미확인')}</span></td>
      <td class="slink">${r.jalan ? `<a href="${esc(r.jalan)}" target="_blank" rel="noopener">자란넷</a>` : ''}</td>
    </tr>
    <tr class="srow2"><td colspan="4"><span class="snote2">${esc(r.why)}</span>
      ${r.evidenceNote ? `<span class="sevnote">근거 — ${esc(r.evidenceNote)}</span>` : ''}</td></tr>`).join('');

  const alts = (t.roundAlternatives?.rows ?? []).map((x) => `
    <tr><td class="ck">${esc(x.day)}</td><td>${esc(x.course)}</td><td class="tfee">${esc(x.plan)}</td><td class="ttee"><strong>${esc(x.total)}</strong></td></tr>`).join('');

  const days = (t.days ?? []).map((d) => `
    <div class="dcard">
      <div class="dhead"><span class="dname on">${esc(d.name)}</span><span class="dlabel">${esc(d.label)}</span><span class="dtag">${esc(d.date)}</span></div>
      <ol class="timeline">${(d.blocks ?? []).map((b) => `<li><span class="tt">${esc(b.time)}</span><span class="tx">${esc(b.text)}</span></li>`).join('')}</ol>
      ${d.note ? `<p class="snote${/⚠/.test(d.note) ? ' warn' : ''}">${esc(d.note)}</p>` : ''}
    </div>`).join('');

  const cmp = (t.comparison ?? []).map((r) => `
    <tr><td class="ck">${esc(r.k)}</td>
      <td class="${r.win === 'a' ? 'cwin' : ''}">${esc(r.a)}</td>
      <td class="${r.win === 'b' ? 'cwin' : ''}">${esc(r.b)}</td></tr>`).join('');

  const cost = (t.changeCost ?? []).map((c) => `
    <li class="${c.bad ? 'cbad' : 'cok'}"><strong>${esc(c.k)}</strong> — ${esc(c.v)}</li>`).join('');

  return `<section class="decided">
    <div class="dtop">
      <div>
        <span class="dkicker">검토용 · 예약 없음</span>
        <h2>${esc(t.label)} <span class="iata">${esc(t.dates)}</span></h2>
      </div>
      <div class="dflights">
        <div><span class="k">출발</span><strong>${esc(f.outbound?.flightNo ?? '')}</strong> 인천 ${esc(f.outbound?.dep ?? '')} → ${esc(f.outbound?.arr ?? '')} <span class="muted">${esc(f.outbound?.days ?? '')}</span></div>
        <div><span class="k">귀국</span><strong>${esc(f.inbound?.flightNo ?? '')}</strong> 구마모토 ${esc(f.inbound?.dep ?? '')} → ${esc(f.inbound?.arr ?? '')} <span class="muted">${esc(f.inbound?.days ?? '')}</span></div>
      </div>
    </div>
    <p class="snote">${esc(t.lede)}</p>

    <div class="sopts">
      <h4>라운딩 3회 — 권장 배정</h4>
      <table class="stable"><tbody>${rounds}</tbody></table>
      ${alts ? `<h4 style="margin-top:14px">같은 날짜의 더 싼 선택지</h4>
      <p class="snote">${esc(t.roundAlternatives.note)}</p>
      <table class="stable ctable"><thead><tr><th>날짜</th><th>코스</th><th>플랜</th><th>총액</th></tr></thead><tbody>${alts}</tbody></table>` : ''}
    </div>

    <div class="dcourses-wrap">${days}</div>

    <div class="decbox"><h4>금~월에서 바꿀 때의 비용</h4><ul class="costlist">${cost}</ul></div>

    ${cmp ? `<div class="sopts"><h4>금~월과 비교</h4>
      <table class="stable ctable"><thead><tr><th></th><th>금~월 (현행)</th><th>토~화 (대안)</th></tr></thead><tbody>${cmp}</tbody></table></div>` : ''}

    <div class="altbox"><h4>판단</h4><p class="snote">${esc(t.verdict)}</p></div>
    ${(t.todo ?? []).length ? `<div class="decbox"><h4>전환 시 할 일</h4><ul>${t.todo.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <p class="snote">확인 기준일 ${esc(t.checkedAt)} · ${esc(t.status)}</p>
  </section>`;
}

export function renderHtml(analysis, opts = {}) {
  const tripLabel = opts.tripLabel ?? '2027년 3월';
  const variants = analysis.variants ?? [analysis];
  const fmt = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' });

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>일본 골프·온천 플래너</title>
<!-- 외부 요청 없음: 네트워크 지연이 첫 페인트를 막지 않도록 시스템 서체만 사용 -->
<style>
:root{
  --bg:#f6f5f2; --panel:#ffffff; --ink:#15171c; --ink2:#5b6270; --line:#e2e0da;
  --accent:#1f6f4a; --accent2:#9a6b2f; --a:#1f6f4a; --b:#2c6ea3; --c:#8a7331; --x:#8d8d93;
  --shadow:0 1px 2px rgba(20,22,28,.05),0 8px 24px rgba(20,22,28,.05);
}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){
  --bg:#12141a; --panel:#1a1d25; --ink:#eef0f4; --ink2:#9aa3b2; --line:#2a2f3a;
  --accent:#5fd39b; --accent2:#d9a85f; --a:#5fd39b; --b:#6fb6e8; --c:#d9c06a; --x:#777d89;
  --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px rgba(0,0,0,.3);
}}
:root[data-theme="dark"]{
  --bg:#12141a; --panel:#1a1d25; --ink:#eef0f4; --ink2:#9aa3b2; --line:#2a2f3a;
  --accent:#5fd39b; --accent2:#d9a85f; --a:#5fd39b; --b:#6fb6e8; --c:#d9c06a; --x:#777d89;
  --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px rgba(0,0,0,.3);
}
*{box-sizing:border-box}
:root{
  --sans:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard","Noto Sans KR",Segoe UI,Roboto,sans-serif;
  --mono:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace;
}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 var(--sans);-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
.cut,.arrivalbox strong,.day .dv,.roundsline strong,.stat b,.wdates,.tripstrip strong,
table.courses td.num,.flights td,.fee{font-family:var(--mono);font-variant-numeric:tabular-nums}
.stat span,.specs dt,.day .dn,.chead .k,.chips .k,.onsenlist .k,.arrivalbox .k,.roundsline .k,.metaline,.conf,.tsome,.nosur{letter-spacing:.01em}
.day .dn,.specs dt,.arrivalbox .k,.day .dn{font-family:var(--mono)}
a{color:var(--b)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
.wrap{max-width:1180px;margin:0 auto;padding:32px 20px 72px}
header.top h1{margin:0 0 6px;font-size:clamp(22px,3.4vw,32px);letter-spacing:-.02em}
header.top .lede{margin:0;color:var(--ink2);font-size:15px}
.metaline{margin-top:14px;display:flex;flex-wrap:wrap;gap:8px;font-size:12.5px;color:var(--ink2)}
.metaline span{background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:3px 10px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:24px 0}
.stat{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:var(--shadow)}
.stat b{display:block;font-size:26px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.stat span{font-size:12.5px;color:var(--ink2)}
.controls{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px;box-shadow:var(--shadow);display:grid;gap:14px;margin-bottom:26px}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.row > label.k{font-size:12.5px;color:var(--ink2);min-width:88px}
input[type=range]{accent-color:var(--accent);width:min(260px,60vw)}
.cut{font-variant-numeric:tabular-nums;font-weight:650;color:var(--accent)}
.toggle{display:inline-flex;align-items:center;gap:6px;font-size:13px;border:1px solid var(--line);border-radius:999px;padding:5px 11px;cursor:pointer;user-select:none;background:transparent}
.toggle input{margin:0;accent-color:var(--accent)}
select{font:inherit;font-size:13px;padding:5px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
h2.sec{font-size:15px;letter-spacing:.02em;text-transform:none;color:var(--ink2);margin:30px 0 12px;font-weight:600}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px}
.card{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--x);border-radius:14px;padding:16px;box-shadow:var(--shadow)}
.card.tier-A{border-left-color:var(--a)} .card.tier-B{border-left-color:var(--b)} .card.tier-C{border-left-color:var(--c)}
.titleline{display:flex;align-items:center;justify-content:space-between;gap:10px}
.card h3{margin:0;font-size:18px;letter-spacing:-.01em}
.iata{font-size:12px;color:var(--ink2);font-weight:500;font-variant-numeric:tabular-nums}
.badge{font-size:11.5px;padding:3px 9px;border-radius:999px;border:1px solid var(--line);white-space:nowrap}
.badge.tA{color:var(--a);border-color:color-mix(in srgb,var(--a) 40%,transparent)}
.badge.tB{color:var(--b);border-color:color-mix(in srgb,var(--b) 40%,transparent)}
.badge.tC{color:var(--c);border-color:color-mix(in srgb,var(--c) 40%,transparent)}
.badge.tX{color:var(--x)}
.sub{margin:4px 0 0;font-size:12.5px;color:var(--ink2)}
.arrivalbox{display:flex;gap:18px;align-items:flex-end;margin:14px 0;padding:12px;border-radius:10px;background:color-mix(in srgb,var(--accent) 7%,transparent)}
.arrivalbox .k{display:block;font-size:11.5px;color:var(--ink2)}
.arrivalbox strong{font-variant-numeric:tabular-nums;font-size:16px}
.arrivalbox .big{font-size:28px;letter-spacing:-.03em;line-height:1.1;color:var(--accent)}
.specs{margin:0;display:grid;gap:7px}
.specs > div{display:flex;gap:10px;font-size:13px}
.specs dt{min-width:64px;color:var(--ink2);font-size:12.5px;margin:0}
.specs dd{margin:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.rating{display:inline-flex;gap:3px}
.dot{width:7px;height:7px;border-radius:50%;background:var(--line)}
.dot.on{background:var(--accent)}
.word{font-size:12.5px}
.muted{color:var(--ink2);font-size:12px}
.conf{font-size:11px;color:var(--ink2);border:1px dashed var(--line);border-radius:6px;padding:1px 6px}
.conf.c-official,.conf.c-verified{color:var(--accent);border-style:solid}
.chips,.onsenlist{margin-top:12px;font-size:12.5px}
.chips .k,.onsenlist .k{display:block;font-size:11.5px;color:var(--ink2);margin-bottom:5px}
.chip{display:inline-block;border:1px solid var(--line);border-radius:7px;padding:2px 8px;margin:0 5px 5px 0;font-size:12px}
.onsenlist ul{margin:0;padding-left:16px}
.note{margin:10px 0 0;font-size:12.5px;color:var(--ink2)}
.note.src{color:var(--accent2)}
.flights{width:100%;border-collapse:collapse;margin-top:14px;font-size:12.5px;display:block;overflow-x:auto}
.flights th{text-align:left;font-weight:600;color:var(--ink2);font-size:11.5px;border-bottom:1px solid var(--line);padding:5px 8px 5px 0}
.flights td{padding:5px 8px 5px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 50%,transparent);font-variant-numeric:tabular-nums}
.flights td.arr{color:var(--accent);font-weight:600}
.card.off{display:none}
.badges{display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}
.badge.early{color:var(--bg);background:var(--accent);border-color:var(--accent);font-weight:650}
.arrivalbox .earlyslot{opacity:.55}
.arrivalbox .earlyslot.hit{opacity:1}
.arrivalbox .earlyslot.hit strong{color:var(--accent)}
.specs .yes{color:var(--accent);font-weight:600;font-size:12.5px}
.specs .no{color:var(--ink2);font-size:12.5px}
.stat.accent{border-color:color-mix(in srgb,var(--accent) 45%,var(--line));background:color-mix(in srgb,var(--accent) 7%,var(--panel))}
.stat.accent b{color:var(--accent)}
.flights tr.early td{background:color-mix(in srgb,var(--accent) 8%,transparent)}
.promo{background:var(--panel);border:1px solid color-mix(in srgb,var(--b) 35%,var(--line));border-left:3px solid var(--b);border-radius:14px;padding:15px 17px;box-shadow:var(--shadow);margin:18px 0 14px}
.promo.stale{border-left-color:var(--accent2);border-color:color-mix(in srgb,var(--accent2) 40%,var(--line))}
.phead{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap}
.pkicker{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.05em;color:var(--bg);background:var(--b);border-radius:4px;padding:2px 7px;margin-bottom:6px}
.promo.stale .pkicker{background:var(--accent2)}
.promo h3{margin:0;font-size:17px;letter-spacing:-.02em}
.promo h3 strong{color:var(--b);font-size:20px;font-family:var(--mono)}
.pcheck{display:flex;flex-direction:column;align-items:flex-end;gap:2px}
.pdate{font-family:var(--mono);font-size:11px;color:var(--ink2)}
.pago{font-size:10.5px;color:var(--ink2);border:1px solid var(--line);border-radius:999px;padding:1px 8px}
.pago.warn{color:var(--accent2);border-color:color-mix(in srgb,var(--accent2) 45%,transparent)}
.pgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-top:13px}
.pcard{border:1px solid var(--line);border-radius:12px;padding:12px 13px}
.pcard.on{border-color:color-mix(in srgb,var(--b) 45%,transparent);background:color-mix(in srgb,var(--b) 5%,transparent)}
.pcard.off{opacity:.72}
.pctop{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}
.pctop strong{font-size:14px}
.pcbadge{font-size:10px;font-weight:700;border-radius:4px;padding:2px 6px;color:var(--ink2);border:1px solid var(--line);white-space:nowrap}
.pcbadge.on{color:var(--bg);background:var(--b);border-color:var(--b)}
.pcrate{display:flex;align-items:baseline;gap:7px;margin:9px 0 10px}
.pcnum{font-family:var(--mono);font-size:26px;font-weight:650;letter-spacing:-.03em;color:var(--ink2)}
.pcard.on .pcnum{color:var(--b)}
.pclab{font-size:11px;color:var(--ink2)}
.pckrw{font-family:var(--mono);font-size:13px;font-weight:650;color:var(--ink2);font-variant-numeric:tabular-nums}
.pcard.on .pckrw{color:var(--accent)}
.pnf{margin-top:12px;padding-top:11px;border-top:1px solid var(--line)}
.pnf .k{display:block;font-size:10.5px;color:var(--ink2);font-weight:650;margin-bottom:4px}
.pnf ul{margin:0;padding-left:16px;font-size:11px;color:var(--ink2);line-height:1.55}
.pchow{margin:8px 0 0;font-size:11.5px;color:var(--ink2);line-height:1.5}
.pcsum{margin:6px 0 0;font-size:11px;color:var(--ink2);line-height:1.5;opacity:.85}
.pcwarn{margin:8px 0 0;font-size:11.5px;color:var(--accent2);line-height:1.5}
.pclinks{display:flex;gap:6px;flex-wrap:wrap;align-items:stretch;margin-top:11px}
.cta.evt{background:var(--b);font-size:12px;padding:8px 13px;line-height:1.35;text-align:left}
.cta.sub{background:transparent;color:var(--ink2);border:1px solid var(--line);font-size:11.5px;padding:8px 12px}
.cta.sub:hover{color:var(--ink);border-color:var(--ink2);filter:none}
.pcsrc{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px}
.plinks{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:13px}
.plink{font-size:11.5px;color:var(--ink2);border:1px solid var(--line);border-radius:999px;padding:5px 11px;text-decoration:none}
.plink:hover{color:var(--ink);border-color:var(--ink2)}
.plink.dead{color:var(--accent2);border-color:color-mix(in srgb,var(--accent2) 40%,transparent);text-decoration:line-through}
.pnote,.pstale{margin:11px 0 0;font-size:11.5px;color:var(--ink2)}
.paction{margin:10px 0 0;padding:9px 11px;border-radius:9px;background:color-mix(in srgb,var(--accent) 8%,transparent);border:1px solid color-mix(in srgb,var(--accent) 32%,transparent);font-size:12px;color:var(--ink);line-height:1.55;font-weight:500}
.pstale{color:var(--accent2)}
.decided{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:14px;padding:16px 18px;box-shadow:var(--shadow);margin:18px 0 16px}
.dtop{display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap;align-items:flex-start}
.dkicker{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.06em;color:var(--bg);background:var(--accent);border-radius:4px;padding:2px 7px;margin-bottom:6px}
.decided h2{margin:0;font-size:19px;letter-spacing:-.02em}
.dflights{display:grid;gap:4px;font-size:12.5px}
.dflights .k{display:inline-block;min-width:32px;font-size:11px;color:var(--ink2)}
.dflights strong{font-family:var(--mono);font-size:12px}
.abnb{margin-top:14px;border:1px solid color-mix(in srgb,var(--b) 35%,var(--line));border-radius:12px;padding:12px 13px;background:color-mix(in srgb,var(--b) 4%,transparent)}
.abtop{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}
.abtop strong{font-size:13.5px;line-height:1.4}
.abarea{margin:4px 0 0;font-size:12px;color:var(--accent)}
.abunits{display:flex;gap:6px;flex-wrap:wrap;margin:9px 0}
.abunit{font-size:11px;border:1px solid var(--line);border-radius:6px;padding:3px 8px;font-variant-numeric:tabular-nums}
.abunit b{font-family:var(--mono);color:var(--b)}
.abnote{margin:4px 0 0;font-size:11.5px;color:var(--ink2);line-height:1.5}
.abnote .k{display:inline-block;min-width:44px;font-size:10.5px;color:var(--ink2);font-weight:600}
.abnote.warn{color:var(--accent2)}
.abnote.ok{color:var(--accent)}
.abnote.ok .k{color:var(--accent)}
.abnote.warn .k{color:var(--accent2)}
.abunconf{margin-top:9px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--line) 60%,transparent)}
.abunconf .k{display:block;font-size:10.5px;color:var(--accent2);font-weight:650;margin-bottom:4px}
.abunconf ul{margin:0;padding-left:16px;font-size:11px;color:var(--ink2);line-height:1.5}
.dateopt.chosen{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--accent) 30%,transparent)}
.dates{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-top:14px}
.dateopt{border:1px solid var(--line);border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;gap:2px}
.dateopt.good{border-color:color-mix(in srgb,var(--accent) 50%,transparent);background:color-mix(in srgb,var(--accent) 6%,transparent)}
.dateopt.bad{border-color:color-mix(in srgb,var(--accent2) 45%,transparent);background:color-mix(in srgb,var(--accent2) 6%,transparent);opacity:.85}
.dateopt strong{font-family:var(--mono);font-size:14px;letter-spacing:-.01em}
.satday{font-size:11px;color:var(--ink2);font-family:var(--mono)}
.datetag{font-size:11px;color:var(--ink2)}
.dateopt.good .datetag{color:var(--accent)}
.dateopt.bad .datetag{color:var(--accent2)}
.dcourses{display:grid;gap:7px;margin-top:14px}
.dcourse{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:10px;padding:8px 11px;font-size:12.5px}
.dcourse > div{flex:1;min-width:0}
.dcourse strong{display:block;font-size:13px}
.dcourse .muted{display:block;font-size:11px}
.dcfee{display:block;font-size:11px;color:var(--accent2);margin-top:2px;font-variant-numeric:tabular-nums}
.dctwo{display:block;font-size:11px;color:var(--accent);font-weight:600;margin-top:1px}
.dcons{display:block;font-size:11px;color:#a8572f;font-weight:600;margin-top:1px}
:root:not([data-theme="light"]) .dcons{color:#d98a5a}
:root[data-theme="dark"] .dcons{color:#d98a5a}
.schosen{margin:0 0 10px;padding:9px 11px;border-radius:9px;background:color-mix(in srgb,var(--accent) 7%,transparent);border:1px solid color-mix(in srgb,var(--accent) 30%,transparent)}
.schosen .k{display:block;font-size:10.5px;color:var(--accent);font-weight:650;margin-bottom:4px}
.schosen ul{margin:0;padding-left:16px;font-size:11.5px;line-height:1.55}
.dcday{font-family:var(--mono);font-size:11px;font-weight:700;color:var(--bg);background:var(--c);border-radius:5px;padding:2px 7px;white-space:nowrap}
.dcteewrap{display:flex;flex-direction:column;align-items:flex-end;gap:2px}
.dctee{font-family:var(--mono);font-size:16px;font-weight:650;color:var(--accent);white-space:nowrap}
.dcstat{font-size:9.5px;font-weight:700;border-radius:4px;padding:1px 5px;white-space:nowrap}
.dcstat.ok{color:var(--bg);background:var(--accent)}
.dcstat.pending{color:var(--accent2);border:1px solid color-mix(in srgb,var(--accent2) 50%,transparent)}
.dbase.warn{color:var(--accent2)}
.dbase.warn .k{color:var(--accent2)}
.dlodge{display:grid;gap:6px;margin-top:12px}
.lodge{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:10px;padding:8px 11px;font-size:12px}
.lodge > div{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.lodge strong{font-size:13px}
.ltype{font-size:10.5px;color:var(--accent);font-weight:600}
.lodge .muted{font-size:11px;line-height:1.45}
.lnight{font-family:var(--mono);font-size:11px;font-weight:700;color:var(--bg);background:var(--ink2);border-radius:5px;padding:2px 8px;white-space:nowrap}
.dmeals{margin-top:12px}
.dmeals > .k{display:block;font-size:11px;color:var(--accent);font-weight:600;margin-bottom:6px}
.meal{display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-top:1px solid color-mix(in srgb,var(--line) 55%,transparent);font-size:12px}
.meal:first-of-type{border-top:0}
.meal > div{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.meal strong{font-size:12.5px}
.meal .muted{font-size:11px;line-height:1.45}
.mday{font-family:var(--mono);font-size:11px;font-weight:700;color:var(--bg);background:var(--accent2);border-radius:5px;padding:2px 8px;white-space:nowrap}
.dlodging{margin:6px 0 0;font-size:11.5px;color:var(--accent)}
.dlodging span{display:inline-block;color:var(--ink2);min-width:34px;font-size:10.5px}
.dbase{margin:9px 0 0;font-size:12px;color:var(--ink2);line-height:1.5}
.dbase .k{display:inline-block;min-width:48px;font-size:11px;color:var(--accent);font-weight:600}
.lopts{margin:0 0 16px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:15px 17px;box-shadow:var(--shadow)}
.lopts h4{margin:0 0 11px;font-size:12.5px;color:var(--ink2);font-weight:600}
.loptgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
.lopt{border:1px solid var(--line);border-radius:11px;padding:11px 12px;position:relative;font-size:12px}
.lopt.on{border-color:color-mix(in srgb,var(--accent) 50%,transparent);background:color-mix(in srgb,var(--accent) 6%,transparent)}
.lohead{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.lohead strong{font-size:12.5px;line-height:1.4}
.lodrive{font-family:var(--mono);font-size:13px;font-weight:650;color:var(--ink2);white-space:nowrap}
.lopt.on .lodrive{color:var(--accent)}
.lobadge{display:inline-block;font-size:9.5px;font-weight:700;color:var(--bg);background:var(--accent);border-radius:4px;padding:1px 6px;margin-top:6px}
.lopros,.locons{margin:8px 0 0;padding-left:15px;font-size:11.5px;line-height:1.5}
.lopros li{color:var(--ink)}
.locons li{color:var(--accent2)}
.dactions{margin-top:12px}
.dgrid{display:grid;gap:12px}
.dcard{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px;box-shadow:var(--shadow)}
.dcard.outline{opacity:.75;padding:13px 16px}
.dhead{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.dname{font-family:var(--mono);font-size:13px;font-weight:700;color:var(--ink2);border:1px solid var(--line);border-radius:6px;padding:2px 8px}
.dname.on{color:var(--bg);background:var(--accent);border-color:var(--accent)}
.dlabel{font-size:15px;font-weight:650;letter-spacing:-.01em}
.dtag{font-size:10.5px;color:var(--ink2);border:1px dashed var(--line);border-radius:5px;padding:1px 6px;margin-left:auto}
.dtag.done{color:var(--accent);border-style:solid;border-color:color-mix(in srgb,var(--accent) 40%,transparent)}
.dsum{margin:7px 0 0;font-size:12.5px;color:var(--ink2)}
.timeline{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:2px}
.tblock{display:grid;grid-template-columns:62px 1fr;gap:12px;padding:10px 0;border-top:1px solid color-mix(in srgb,var(--line) 55%,transparent)}
.tblock:first-child{border-top:0}
.btime{font-family:var(--mono);font-variant-numeric:tabular-nums;font-size:13px;line-height:1.35;display:flex;flex-direction:column}
.btime .bend{font-size:10.5px;color:var(--ink2)}
.btitle{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap}
.btitle strong{font-size:14px;letter-spacing:-.01em}
.bkind{font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;color:var(--bg)}
.k-sight .bkind{background:var(--accent)}
.k-shop .bkind{background:var(--b)}
.k-meal .bkind{background:var(--accent2)}
.k-move .bkind{background:var(--x)}
.k-golf .bkind{background:var(--c)}
.k-onsen .bkind{background:#a8572f}
:root:not([data-theme="light"]) .k-onsen .bkind{background:#d98a5a}
:root[data-theme="dark"] .k-onsen .bkind{background:#d98a5a}
.bja{font-size:11px;color:var(--ink2)}
.bdetail{margin:5px 0 0;font-size:12.5px;line-height:1.55}
.bmetas{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.bmeta{font-size:10.5px;color:var(--ink2);border:1px solid var(--line);border-radius:5px;padding:1px 6px;font-variant-numeric:tabular-nums}
.btip{margin:6px 0 0;font-size:11.5px;color:var(--accent2)}
.tblock.needs{background:color-mix(in srgb,var(--accent2) 6%,transparent);border-radius:8px;padding-left:8px}
.sopts{margin-top:16px;padding-top:13px;border-top:1px solid var(--line)}
.sopts h4{margin:0 0 7px;font-size:12.5px;color:var(--accent2);font-weight:650}
.snote{margin:0 0 10px;font-size:11.5px;color:var(--ink2);line-height:1.55}
.snote.warn{color:var(--accent2);margin-top:8px}
table.stable{width:100%;border-collapse:collapse;font-size:12px}
table.stable td{padding:7px 8px 7px 0;vertical-align:top}
table.stable tr:not(.srow2){border-top:1px solid color-mix(in srgb,var(--line) 55%,transparent)}
table.stable tr.cur:not(.srow2){background:color-mix(in srgb,var(--accent2) 7%,transparent)}
table.stable tr.bad{opacity:.6}
.sname strong{font-size:12.5px}
.scur{display:inline-block;font-size:9.5px;font-weight:700;color:var(--bg);background:var(--accent2);border-radius:4px;padding:1px 5px;margin-left:5px}
.srec{display:inline-block;font-size:9.5px;font-weight:700;color:var(--bg);background:var(--accent);border-radius:4px;padding:1px 5px;margin-left:5px}
.sons{display:inline-block;font-size:9.5px;font-weight:700;color:#fff;background:#a8572f;border-radius:4px;padding:1px 5px;margin-left:5px}
:root:not([data-theme="light"]) .sons{background:#c97a4a}
:root[data-theme="dark"] .sons{background:#c97a4a}
.snew{display:inline-block;font-size:9.5px;font-weight:650;color:var(--b);border:1px solid color-mix(in srgb,var(--b) 45%,transparent);border-radius:4px;padding:1px 5px;margin-left:5px}
.sonsen{display:block;color:var(--accent2);margin-bottom:3px}
table.stable tr.ons:not(.srow2){background:color-mix(in srgb,#a8572f 7%,transparent)}
table.stable tr.rec:not(.srow2){background:color-mix(in srgb,var(--accent) 8%,transparent)}
.sdist{white-space:nowrap;font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--ink2);font-size:11.5px}
.sfee{font-size:11px;color:var(--ink2)}
.slink{white-space:nowrap}
.slink a{font-size:10.5px;color:var(--b);text-decoration:none;border:1px solid var(--line);border-radius:5px;padding:1px 5px;margin-right:3px}
.wtag{font-size:10px;font-weight:650;border-radius:4px;padding:2px 6px;white-space:nowrap;border:1px solid var(--line);color:var(--ink2)}
.wtag.w-ok{color:var(--bg);background:var(--accent);border-color:var(--accent)}
.wtag.w-mid{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 45%,transparent)}
.wtag.w-no{color:var(--accent2);border-color:color-mix(in srgb,var(--accent2) 45%,transparent)}
.sev{display:block;font-size:9.5px;margin-top:3px;color:var(--ink2)}
.sev-official-fee{color:var(--accent);font-weight:650}
.sev-reported{color:var(--accent2)}
.sev-verified-date{color:var(--accent);font-weight:700}
.sev-verified-limited{color:var(--accent2);font-weight:650}
.sev-verified-none{color:var(--accent2);font-weight:700}
.sev-window-closed{color:var(--ink2)}
.snote2{display:block;margin-top:5px;font-weight:650;color:var(--ink)}
.sevnote{display:block;margin-top:4px;font-size:10.5px;color:var(--ink2);line-height:1.5}
.smethod{margin:8px 0;font-size:11px;color:var(--ink2)}
.smethod summary{cursor:pointer;color:var(--accent);font-weight:650}
.smethod p{margin:5px 0 0;line-height:1.55;word-break:break-all}
/* 목적지 탭 */
.desttabs{display:flex;gap:8px;margin:0 0 16px;flex-wrap:wrap}
.dtab{appearance:none;cursor:pointer;font:inherit;font-size:14px;font-weight:650;color:var(--ink2);
  background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 16px;
  display:flex;align-items:baseline;gap:8px;box-shadow:var(--shadow)}
.dtab span{font-size:10.5px;font-weight:500;color:var(--x)}
.dtab:hover{color:var(--ink)}
.dtab.on{color:var(--bg);background:var(--accent);border-color:var(--accent)}
.dtab.on span{color:var(--bg);opacity:.75}
.dtab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.destpanel{display:none}
.destpanel.on{display:block}
.dcourses-wrap{display:flex;flex-direction:column;gap:14px;margin-top:16px}
/* 일정 비교표 */
.tcourse.ok .tname strong{color:var(--accent)}
.tcourse.warn .tname strong{color:var(--accent2)}
.tday{white-space:nowrap;font-size:13px}
.tname strong{display:block;font-size:14px}
.tped{display:block;margin-top:4px;font-size:10.5px;color:var(--ink2);line-height:1.5}
.ttee{white-space:nowrap;font-size:12.5px;font-variant-numeric:tabular-nums}
.tfee{font-size:12px;line-height:1.5}
/* 비교표 */
.ctable th{font-size:11px;color:var(--ink2);text-align:left;padding:6px 10px;border-bottom:1px solid var(--line)}
.ctable td{font-size:12px;line-height:1.55;padding:8px 10px;vertical-align:top}
.ctable .ck{font-weight:650;color:var(--ink2);white-space:nowrap}
.ctable .cwin{color:var(--accent);font-weight:650}
.costlist li{margin:6px 0;line-height:1.6}
.costlist .cbad strong{color:var(--accent2)}
.costlist .cok strong{color:var(--accent)}
.sev-booked{color:var(--accent);font-weight:700}
.pcard.rep{border-color:color-mix(in srgb,var(--accent2) 45%,var(--line))}
.pcbadge.rep{color:var(--bg);background:var(--accent2);border-color:var(--accent2)}
.pcev{margin:4px 0 0;font-size:10.5px;line-height:1.5;color:var(--ink2)}
@media (max-width:680px){
  .ctable td,.ctable th{font-size:11px;padding:6px 7px}
  .dtab{flex:1 1 auto;justify-content:center}
}
.srow2 td{padding:0 0 9px;font-size:11px;color:var(--ink2);line-height:1.5}
@media (max-width:680px){
  table.stable td{display:block;padding:2px 0}
  table.stable tr:not(.srow2){padding:8px 0}
  .sdist,.wtag,.sfee{display:inline-block;margin:3px 8px 2px 0}
}
.altbox,.decbox{margin-top:16px;padding-top:13px;border-top:1px solid var(--line)}
.altbox h4,.decbox h4{margin:0 0 9px;font-size:12px;color:var(--ink2);font-weight:600;letter-spacing:.02em}
.alt{margin-bottom:11px;font-size:12.5px}
.alt strong{font-size:13px}
.altwhen{font-size:10.5px;color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 40%,transparent);border-radius:5px;padding:1px 6px;margin-left:6px}
.alt p{margin:4px 0 0;color:var(--ink2);line-height:1.55}
.decbox ul{margin:0;padding-left:17px;font-size:12.5px;color:var(--ink)}
.decbox li{margin-bottom:5px}
@media (max-width:680px){
  .tblock{grid-template-columns:52px 1fr;gap:9px}
  .btime{font-size:12px}
  .dtop{gap:12px}
  .decided{padding:14px}
  .dates{grid-template-columns:1fr 1fr}
}
.windows{margin:26px 0 8px}
.wgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}
.win{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:12px;padding:13px 14px;box-shadow:var(--shadow)}
.win.caution{border-left-color:var(--accent2)}
.wdates{font-size:17px;font-weight:650;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.wdates .arrow{color:var(--ink2);font-weight:400;margin:0 2px}
.wtags{margin:6px 0 8px}
.win ul{margin:0;padding-left:16px;font-size:12.5px;color:var(--ink2)}
.win li{margin-bottom:3px}
.dayplan{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:13px 0}
.day{border:1px solid var(--line);border-radius:9px;padding:8px 9px;display:flex;flex-direction:column;gap:2px;min-width:0}
.day.golfday{background:color-mix(in srgb,var(--accent) 7%,transparent);border-color:color-mix(in srgb,var(--accent) 30%,var(--line))}
.day .dn{font-size:11px;font-weight:700;color:var(--ink2)}
.day .dv{font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.day .dd{font-size:10.5px;color:var(--ink2);line-height:1.35}
.day .dd.on{color:var(--accent)}
.day .dd.off{color:var(--accent2)}
.roundsline{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:12.5px}
.roundsline .k{font-size:11.5px;color:var(--ink2)}
.roundsline strong{font-size:17px;color:var(--accent)}
.roundsline strong.r1{color:var(--accent2)}
.roundsline strong.r0{color:var(--x)}
.coursebox{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}
.chead{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:7px}
.chead .k{font-size:11.5px;color:var(--ink2)}
.chead .k strong{color:var(--accent)}
.verify{font-size:11px;color:var(--b);text-decoration:none;white-space:nowrap}
.verify:hover{text-decoration:underline}
table.courses{width:100%;border-collapse:collapse;font-size:12.5px}
table.courses td{padding:6px 6px 6px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 55%,transparent);vertical-align:top}
table.courses tr.usable td:first-child{border-left:2px solid var(--accent);padding-left:7px}
table.courses td.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--ink2);font-size:12px}
.ja{display:block;font-size:10.5px;color:var(--ink2)}
.ped{display:block;font-size:10.5px;color:var(--accent2);margin-top:1px}
.tsome{display:inline-block;font-size:10.5px;padding:2px 6px;border-radius:5px;white-space:nowrap;border:1px solid var(--line);color:var(--ink2)}
.tsome.ok2{background:var(--accent);color:var(--bg);border-color:var(--accent);font-weight:650}
.tsome.ok{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 50%,transparent);font-weight:600}
.tnote{display:block;font-size:10.5px;color:var(--accent2);margin-top:4px;white-space:normal;max-width:34ch;line-height:1.4}
.wkend{display:block;font-size:10px;font-weight:650;color:var(--accent);margin-top:2px}
.wkno{display:block;font-size:10px;color:var(--accent2);margin-top:2px}
.day.dead{background:transparent;border-color:var(--line);opacity:.7}
.day.thin{background:color-mix(in srgb,var(--accent) 3%,transparent)}
.day .dn em{font-style:normal;font-size:9px;font-weight:600;color:var(--accent2);margin-left:4px;letter-spacing:.02em}
.roundsline .of{font-size:12px;font-weight:400;color:var(--ink2)}
.nosur{display:block;font-size:10px;color:var(--accent);font-weight:650;margin-top:2px}
.fee{display:block;font-size:10px;color:var(--ink2);margin-top:1px}
.tsome.maybe{color:var(--b);border-color:color-mix(in srgb,var(--b) 45%,transparent)}
.tripstrip{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0;padding:10px 12px;border:1px solid var(--line);border-radius:10px}
.tripstrip .leg{display:flex;flex-direction:column;gap:1px}
.tripstrip .k{font-size:11px;color:var(--ink2)}
.tripstrip strong{font-size:16px;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.tripstrip .muted{font-size:10.5px}
.tripstrip .rounds strong{color:var(--ink2)}
.tripstrip .rounds.r3 strong,.tripstrip .rounds.r4 strong,.tripstrip .rounds.r5 strong{color:var(--accent)}
.note.ret{color:var(--ink);font-size:12.5px}
.note.warn{color:var(--accent2)}
.stat .unit{font-size:14px;font-weight:400;color:var(--ink2);margin-left:1px}
.mark{display:inline-block;margin-left:6px;font-size:10px;font-weight:650;color:var(--bg);background:var(--accent);border-radius:4px;padding:1px 4px;vertical-align:1px}
.empty{color:var(--ink2);font-size:13.5px;padding:18px;border:1px dashed var(--line);border-radius:12px}
@media (max-width:680px){
  .wrap{padding:20px 14px 56px}
          .stats{grid-template-columns:repeat(2,1fr);gap:8px}
  .stat{padding:11px 12px;border-radius:12px}
  .stat b{font-size:22px}
  .wgrid{grid-template-columns:1fr;gap:8px}
  .grid{grid-template-columns:1fr;gap:10px}
  .card{padding:14px;border-radius:12px}
  .dayplan{grid-template-columns:repeat(2,1fr)}
  .arrivalbox{flex-wrap:wrap;gap:12px 20px}
  .arrivalbox .big{font-size:25px}
  .controls{padding:13px;gap:11px}
  .row{gap:7px}
  .row > label.k{min-width:100%;margin-bottom:-2px}
  input[type=range]{width:100%}
  .toggle{padding:7px 12px;font-size:12.5px}
  select{padding:7px 9px}
  .row > label.k[for=sort]{min-width:auto;margin:0}
  .specs dt{min-width:56px}
  .chead{flex-direction:column;gap:3px}
  /* 코스 표 → 행 단위 블록 */
  table.courses tr{display:block;padding:9px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 55%,transparent)}
  table.courses tr:last-child{border-bottom:0}
  table.courses tr.usable td:first-child{border-left:0;padding-left:0}
  table.courses tr.usable{border-left:2px solid var(--accent);padding-left:9px}
  table.courses td{display:block;border:0;padding:0}
  table.courses td.num{display:inline-block;margin:3px 10px 3px 0}
  table.courses td:last-child{margin-top:4px}
  .tsome,.nosur,.fee{display:inline-block;margin-right:6px}
  .flights{font-size:12px}
}
.cta{font:inherit;font-size:13px;font-weight:600;color:var(--bg);background:var(--accent);border:0;border-radius:999px;padding:7px 14px;cursor:pointer}
.cta:hover{filter:brightness(1.08)}
dialog#coursemodal{width:min(860px,94vw);max-height:88vh;padding:0;border:1px solid var(--line);border-radius:16px;background:var(--panel);color:var(--ink);box-shadow:0 24px 64px rgba(0,0,0,.28);overflow:hidden}
dialog#coursemodal::backdrop{background:rgba(10,12,16,.55);backdrop-filter:blur(2px)}
dialog#coursemodal[open]{display:flex;flex-direction:column}
.mhead{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:16px 18px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.mhead h2{margin:0;font-size:17px;letter-spacing:-.01em}
.mhead p{margin:3px 0 0;font-size:12.5px;color:var(--ink2)}
.mhead p strong{color:var(--accent)}
.mactions{display:flex;align-items:center;gap:8px}
.mclose{font:inherit;font-size:12.5px;color:var(--ink2);background:transparent;border:1px solid var(--line);border-radius:999px;padding:6px 13px;cursor:pointer}
.mclose:hover{color:var(--ink);border-color:var(--ink2)}
.mbody{overflow-y:auto;padding:4px 18px 18px}
table.mtable{width:100%;border-collapse:collapse;font-size:13px}
table.mtable thead th{position:sticky;top:0;background:var(--panel);text-align:left;font-size:11px;font-weight:600;color:var(--ink2);padding:9px 10px 7px 0;border-bottom:1px solid var(--line);z-index:1}
tr.aphead th{text-align:left;padding:16px 0 6px;font-weight:600;border-bottom:1px solid color-mix(in srgb,var(--line) 60%,transparent)}
.apcode{font-family:var(--mono);font-size:11px;color:var(--bg);background:var(--ink2);border-radius:4px;padding:2px 5px;margin-right:6px}
.apcity{font-size:14.5px;letter-spacing:-.01em}
.apmeta{font-size:11.5px;color:var(--ink2);font-weight:400;margin-left:8px}
.apcount{float:right;font-size:11px;color:var(--ink2);border:1px solid var(--line);border-radius:999px;padding:2px 8px;font-weight:500}
.apcount.on{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 45%,transparent)}
table.mtable td{padding:8px 10px 8px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 45%,transparent);vertical-align:top}
table.mtable tr.usable .cname{border-left:2px solid var(--accent);padding-left:9px}
table.mtable tr.nope{opacity:.62}
.cname strong{font-weight:600}
.cdist{white-space:nowrap;font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--ink2);font-size:12px}
.cts{white-space:nowrap}
.crem{font-size:12px;color:var(--ink2)}
.bk{display:inline-block;font-size:10.5px;font-weight:650;padding:2px 7px;border-radius:5px;margin:0 4px 3px 0;text-decoration:none;white-space:nowrap}
.bk.gora{color:#fff;background:#bf0000}
.bk.jalan{color:#fff;background:#f06400}
.bk.gora:hover,.bk.jalan:hover{filter:brightness(1.12)}
.bk.none{color:var(--ink2);background:transparent;border:1px dashed var(--line);font-weight:400}
.bk.none a{color:var(--b)}
.pres{display:inline-block;font-size:9.5px;font-weight:700;color:var(--accent2);border:1px solid color-mix(in srgb,var(--accent2) 45%,transparent);border-radius:4px;padding:1px 4px;margin-left:5px;vertical-align:1px}
.bkcell,.cbk{white-space:nowrap}
.mnote{margin:16px 0 0;padding:11px 13px;border-radius:10px;background:color-mix(in srgb,var(--accent2) 8%,transparent);border:1px solid color-mix(in srgb,var(--accent2) 28%,var(--line));font-size:12px;color:var(--ink2)}
tbody.apgroup.off,table.mtable tr.off{display:none}
@media (max-width:680px){
  dialog#coursemodal{width:100vw;max-width:100vw;max-height:92vh;margin:auto 0 0;border-radius:16px 16px 0 0;border-bottom:0}
  .mhead{padding:14px}
  .mbody{padding:0 14px 20px}
  table.mtable thead{display:none}
  table.mtable tr{display:block}
  table.mtable td{display:block;border:0;padding:1px 0}
  table.mtable tbody tr.usable,table.mtable tbody tr.nope{padding:10px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 45%,transparent)}
  table.mtable tr.usable .cname{padding-left:9px}
  table.mtable tr.usable{border-left:2px solid var(--accent);padding-left:9px}
  table.mtable tr.usable .cname{border-left:0;padding-left:0}
  .cdist,.cts,.cbk{display:inline-block;margin:3px 10px 2px 0}
  tr.aphead th{padding:14px 0 4px}
  .apmeta{display:block;margin:2px 0 0}
  .apcount{float:none;display:inline-block;margin-top:4px}
}
footer{margin-top:44px;padding-top:18px;border-top:1px solid var(--line);font-size:12.5px;color:var(--ink2)}
footer code{background:var(--panel);border:1px solid var(--line);border-radius:5px;padding:1px 5px;font-size:11.5px}
footer ul{padding-left:18px}
.banner{margin:0 0 22px;padding:12px 14px;border-radius:12px;border:1px solid color-mix(in srgb,var(--accent2) 40%,var(--line));background:color-mix(in srgb,var(--accent2) 8%,transparent);font-size:13px}
</style>
</head>
<body>
<div class="wrap">
<header class="top">
  <h1>구마모토 골프·온천 3박 4일</h1>
  <p class="lede"><strong>구마모토 3박 4일.</strong> 금~월(03-05~03-08)이 현행 일정이고, 하루 뒤로 민 토~화(03-06~03-09)를 대안으로 함께 검토합니다. 아래 탭에서 전환하세요.</p>
  <div class="metaline">
    <span>갱신 ${esc(fmt.format(new Date(analysis.generatedAt)))}</span>
    <span>데이터: ${esc(analysis.sourceLabel)}</span>
    <span>커트오프 ${esc(analysis.cutoff)}</span>
    <span>구마모토 (KMJ)</span>
  </div>
</header>

<nav class="desttabs" role="tablist">
  <button class="dtab on" data-dest="KMJ" role="tab" aria-selected="true">금~월 <span>03-05~08 · 현행</span></button>
  ${analysis.satTue ? '<button class="dtab" data-dest="ST" role="tab" aria-selected="false">토~화 <span>03-06~09 · 대안</span></button>' : ''}
</nav>

<div class="destpanel on" id="dest-KMJ">
${analysis.source !== 'api' ? `<p class="banner"><strong>비행편은 공항 공식 시간표로 확인됨.</strong> TW287 인천 07:50→구마모토 09:25 / KE2156 구마모토 19:35→인천 21:20, 둘 다 매일 운항. 골프장 요금·2사무 조건은 확인 기준일이 표시된 공개 플랜이며 2027년 3월 춘계 요금은 미공개입니다.</p>` : ''}

${analysis.promos ? promoPanel(analysis.promos) : ''}
${analysis.itinerary ? itineraryPanel(analysis.itinerary) : ''}
</div>

${analysis.satTue ? `<div class="destpanel" id="dest-ST">${satTuePanel(analysis.satTue)}</div>` : ''}


${courseModal(analysis)}

<footer>
  <p><strong>판정 방식</strong> — 한국·일본은 시차가 없으므로 <em>현지 도착시각 = 인천 출발시각 + 운항시간</em>으로 계산했습니다. 운항시간은 노선별 표준 block time 추정치입니다.</p>
  <ul>
    <li>2027년 3월은 <strong>IATA 동계시즌(~3/27)과 하계시즌(3/28~)이 갈리는 달</strong>입니다. 3월 하순 출발이면 하계 스케줄을 확인하세요.</li>
    <li>홋카이도·도호쿠 공항은 3월 골프 코스가 적설 휴장이라 온천 전용으로 분류했습니다.</li>
    <li>골프장 티업은 보통 현지 도착 후 2시간 이상 필요합니다(수하물·렌터카·이동). 도착 12:00이면 오후 1~2시 티업이 현실적입니다.</li>
    <li><strong>목요일 티업</strong> = 도착 + 2시간(수하물·렌터카·이동). 12:00 이전이면 '여유', 13:30 이전 '가능', 14:30 이전 '타이트'(3월 일몰 18시 전후, 셀프 18홀 4시간 30분).</li>
    <li><strong>귀국일 라운딩</strong>은 조조 티업 07:00 + 18홀 5시간 = 12:00 종료, 여기에 공항이동 1시간·수속 2시간을 더해 <strong>귀국편이 15:00 이후</strong>여야 성립합니다.</li>
    <li><strong>금~월 일정의 실익은 월요일입니다.</strong> '평일 2사무 보증' 플랜은 토·일·공휴일에 쓸 수 없는데, 귀국일이 월요일(평일)이라 그대로 쓸 수 있습니다. 주말 라운딩은 일요일 1회뿐입니다.</li>
    <li><strong>2인 플레이</strong>: 일본은 3~4인 플레이가 기본이고 2사무는 1인당 500~2,200엔 할증이 붙습니다. <em>割増なし(할증 없음) 플랜은 평일 한정이 많고 토·일·공휴일은 2사무 대상 제외</em>가 흔합니다 — 목·금은 문제없지만 <strong>일요일은 코스 선택이 좁아집니다</strong>.</li>
    <li>일요일 현지 활동 마감 = 귀국편 출발 − 수속 2시간 − 공항이동 1시간. 1일 1왕복 노선은 낮에 떠서 일요일이 거의 사라집니다.</li>
  </ul>
  <p>갱신: <code>npm run build</code> · 실제 스케줄 반영: <code>npm run build:api</code> · 주간 배치: <code>npm run weekly</code></p>
</footer>
</div>

<script>
(function(){
  const tabs = document.querySelectorAll('.dtab');
  if (tabs.length > 1) {
    tabs.forEach((btn) => btn.addEventListener('click', () => {
      const dest = btn.dataset.dest;
      tabs.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      document.querySelectorAll('.destpanel').forEach((p) => p.classList.toggle('on', p.id === 'dest-' + dest));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      try { localStorage.setItem('jgo-dest', dest); } catch (e) {}
    }));
    try {
      const saved = localStorage.getItem('jgo-dest');
      if (saved) { const b = document.querySelector('.dtab[data-dest="' + saved + '"]'); if (b) b.click(); }
    } catch (e) {}
  }
})();
(function(){
  const modal = document.getElementById('coursemodal');
  if (!modal) return;
  const mfilter = document.getElementById('mfilter');
  const mbook = document.getElementById('mbook');
  const mpres = document.getElementById('mpres');
  function applyModalFilter(){
    modal.querySelectorAll('tbody.apgroup').forEach(g=>{
      let shown = 0;
      g.querySelectorAll('tr[data-usable]').forEach(tr=>{
        let ok = true;
        if (mfilter.checked && tr.dataset.usable !== '1') ok = false;
        if (ok && mbook.checked && tr.dataset.bookable !== '1') ok = false;
        if (ok && mpres.checked && tr.dataset.prestige !== '1') ok = false;
        tr.classList.toggle('off', !ok);
        if (ok) shown++;
      });
      g.classList.toggle('off', shown === 0);
    });
  }
  document.querySelectorAll('.openmodal').forEach(b=>b.addEventListener('click', ()=>{ applyModalFilter(); modal.showModal(); }));
  [mfilter, mbook, mpres].forEach(el=>el.addEventListener('change', applyModalFilter));
  modal.querySelector('.mclose').addEventListener('click', ()=>modal.close());
  modal.addEventListener('click', (e)=>{ if (e.target === modal) modal.close(); });
})();
</script>
</body>
</html>`;
}
