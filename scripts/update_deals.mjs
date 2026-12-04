#!/usr/bin/env node
/**
 * 오늘의 특가픽 — data/deals.json 갱신 뼈대
 * ---------------------------------------------------------------
 * 사용법
 *   node scripts/update_deals.mjs                    # deals.json 검증만 (기본)
 *   node scripts/update_deals.mjs --from <파일.json>  # 후보 목록으로 deals.json 갱신
 *   node scripts/update_deals.mjs --check            # 검증 실패 시 종료코드 1
 *
 * 후보 파일 형식
 *   { "deals": [ { ... } ] }  또는  [ { ... } ]
 *
 * 상품 1건 형식
 *   {
 *     "id": "living-2026-12-05-01",          (필수, 고유)
 *     "category": "living",                  (필수: living | digital | food)
 *     "title": "상품명",                      (필수)
 *     "summary": ["요약 1", "요약 2", "요약 3"], (2~3줄 권장, 최대 3줄 저장)
 *     "price": 17900,                        (필수, 원 단위 숫자)
 *     "original_price": 29900,               (선택, 있으면 할인율 자동 계산)
 *     "link": "https://link.coupang.com/a/xxxxx"  (선택, 쿠팡 도메인만 허용)
 *   }
 *
 * 쿠팡 파트너스 Open API 연동 지점
 *   최종승인(누적 15만 원) 후 발급되는 Access Key / Secret Key 가
 *   환경변수 COUPANG_PARTNERS_ACCESS_KEY, COUPANG_PARTNERS_SECRET_KEY 로
 *   들어오면 fetchCoupangDeals() 를 실제 API 호출로 채우면 된다.
 *   키가 없으면 기존 deals.json 을 그대로 두고 조용히 종료한다(종료코드 0).
 */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DEALS_PATH = path.join(ROOT, 'data', 'deals.json');
const VALID_CATEGORIES = ['living', 'digital', 'food'];
const COUPANG_LINK = /^https:\/\/([a-z0-9-]+\.)*(link\.)?coupang\.com\//i;

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const fromIdx = args.indexOf('--from');
const fromPath = fromIdx !== -1 ? args[fromIdx + 1] : null;

const KST = (d = new Date()) =>
  new Date(d.getTime() + 9 * 3600 * 1000).toISOString().replace('Z', '+09:00');

function log(msg) {
  console.log(`[deals] ${msg}`);
}

/** 할인율 계산: 직접 넣은 값보다 가격에서 계산한 값을 우선한다. */
function discountRate(deal) {
  if (deal.original_price > 0 && deal.price > 0 && deal.original_price > deal.price) {
    return Math.round(((deal.original_price - deal.price) / deal.original_price) * 100);
  }
  return null;
}

/** 상품 1건 검증·정규화. 문제가 있으면 null 을 돌려준다. */
function normalize(deal, seen) {
  const errors = [];
  if (!deal || typeof deal !== 'object') return { error: '객체가 아님' };

  const id = String(deal.id || '').trim();
  if (!id) errors.push('id 없음');
  else if (seen.has(id)) errors.push(`id 중복: ${id}`);

  const category = String(deal.category || '').trim();
  if (!VALID_CATEGORIES.includes(category)) errors.push(`category 오류: ${category || '(없음)'}`);

  const title = String(deal.title || '').trim();
  if (!title) errors.push('title 없음');

  const price = Number(deal.price);
  if (!Number.isFinite(price) || price <= 0) errors.push('price 오류');

  const original = Number(deal.original_price);
  const hasOriginal = Number.isFinite(original) && original > price;

  let link = null;
  if (deal.link != null && String(deal.link).trim() !== '') {
    const raw = String(deal.link).trim();
    if (!COUPANG_LINK.test(raw)) errors.push(`쿠팡 링크가 아님: ${raw}`);
    else link = raw;
  }

  const summary = Array.isArray(deal.summary)
    ? deal.summary.map((s) => String(s).trim()).filter(Boolean).slice(0, 3)
    : [];
  if (summary.length < 2) errors.push('summary 2줄 이상 필요');

  if (errors.length) return { error: `${title || id || '(제목없음)'} → ${errors.join(', ')}` };

  seen.add(id);
  return {
    deal: {
      id,
      category,
      title,
      summary,
      price: Math.round(price),
      ...(hasOriginal ? { original_price: Math.round(original) } : {}),
      ...(discountRate({ price, original_price: hasOriginal ? original : 0 })
        ? { discount_rate: discountRate({ price, original_price: original }) }
        : {}),
      link,
      sample: link ? Boolean(deal.sample) : true
    }
  };
}

async function readJson(p) {
  return JSON.parse(await readFile(p, 'utf8'));
}

/**
 * 쿠팡 파트너스 Open API 자리.
 * 최종승인 후 키가 발급되면 여기서 상품 목록을 받아 아래 형식으로 돌려주면 된다.
 * 지금은 키가 없으면 null(=변경 없음)을 돌려준다.
 */
async function fetchCoupangDeals() {
  const accessKey = process.env.COUPANG_PARTNERS_ACCESS_KEY;
  const secretKey = process.env.COUPANG_PARTNERS_SECRET_KEY;
  if (!accessKey || !secretKey) {
    log('쿠팡 파트너스 API 키 없음 → 기존 deals.json 유지');
    return null;
  }
  // TODO: 최종승인 후 HMAC 서명으로 상품 검색 API 호출.
  //   GET https://api-gateway.coupang.com/v2/providers/affiliate_open_api/apis/openapi/products/search
  log('API 키는 있으나 연동 미구현 → 기존 deals.json 유지');
  return null;
}

async function main() {
  let current;
  try {
    current = await readJson(DEALS_PATH);
  } catch (e) {
    console.error(`[deals] deals.json 을 읽지 못했습니다: ${e.message}`);
    process.exit(1);
  }

  let candidates = null;
  if (fromPath) {
    const raw = await readJson(path.resolve(ROOT, fromPath));
    candidates = Array.isArray(raw) ? raw : raw.deals;
    if (!Array.isArray(candidates)) {
      console.error('[deals] 후보 파일에 deals 배열이 없습니다');
      process.exit(1);
    }
  } else {
    candidates = await fetchCoupangDeals();
    if (!candidates) {
      // 변경 없이 검증만 하고 종료
      const seen = new Set();
      const problems = (current.deals || [])
        .map((d) => normalize(d, seen))
        .filter((r) => r.error);
      if (problems.length) {
        problems.forEach((p) => console.error(`[deals] 검증 실패: ${p.error}`));
        if (checkOnly) process.exit(1);
      } else {
        log(`검증 통과 (${(current.deals || []).length}건) · 변경 없음`);
      }
      return;
    }
  }

  const seen = new Set();
  const normalized = [];
  const dropped = [];
  for (const c of candidates) {
    const r = normalize(c, seen);
    if (r.deal) normalized.push(r.deal);
    else dropped.push(r.error);
  }
  dropped.forEach((d) => console.error(`[deals] 제외: ${d}`));

  if (!normalized.length) {
    console.error('[deals] 저장할 상품이 없습니다 (전부 제외됨)');
    if (checkOnly) process.exit(1);
    return;
  }

  if (checkOnly) {
    log(`검증 통과 (${normalized.length}건 저장 예정)`);
    return;
  }

  const withLink = normalized.filter((d) => d.link).length;
  const next = {
    ...current,
    partner_disclosure:
      current.partner_disclosure ||
      '이 페이지는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.',
    updated_at: KST(),
    is_sample: withLink === 0,
    deals: normalized
  };

  await writeFile(DEALS_PATH, JSON.stringify(next, null, 2) + '\n', 'utf8');
  log(`deals.json 갱신 완료 · ${normalized.length}건 (실제 링크 ${withLink}건)`);
}

main().catch((e) => {
  console.error(`[deals] 실패: ${e.stack || e.message}`);
  process.exit(1);
});
