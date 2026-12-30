// 문지기: 내 웹사이트에서 온 요청만 받고, 하루 사용 횟수를 제한한다.
const crypto = require('crypto');
const { Say, config } = require('./studio');

const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://yiseungmi.github.io').split(',').map(s => s.trim());
const num = (name, def) => { const n = parseInt(process.env[name], 10); return n >= 0 ? n : def; };
// 하루 한도 (한국 시간 자정에 초기화). 만들기 1번에 유튜브 검색을 최대 2번 쓰므로 전체 50번이 유튜브 하루 100번에 맞다.
const LIMITS = {
  generate: { person: num('LIMIT_PERSON', 5), total: num('LIMIT_TOTAL', 50) },
  analyze: { person: num('LIMIT_PERSON', 5) * 2, total: num('LIMIT_TOTAL', 50) * 2 }
};

// ── 횟수 저장소: Upstash Redis가 연결되어 있으면 거기에, 없으면 서버 메모리에(대략만 맞음) ──
const memory = new Map();
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(commands) {
  const res = await fetch(url.replace(/\/$/, '') + '/pipeline', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands), signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) throw new Error('redis ' + res.status);
  return (await res.json()).map(x => { if (x.error) throw new Error('redis ' + x.error); return x.result; });
}
async function add(key, by) {
  if (url && token) {
    try { return Number((await redis([['INCRBY', key, by], ['EXPIRE', key, 86400]]))[0]); }
    catch (e) { console.error('횟수 저장소 오류 → 메모리로 대신함: ' + e.message); }
  }
  if (memory.size > 5000) memory.clear();
  const n = (memory.get(key) || 0) + by;
  memory.set(key, n);
  return n;
}

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
// 접속 주소는 그대로 저장하지 않고 되돌릴 수 없는 값으로 바꿔, 하루만 보관한다
function person(req) {
  let ip = String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'unknown').trim();
  if (ip.includes(':') && !ip.includes('.')) ip = ip.split(':').slice(0, 4).join(':');
  return crypto.createHmac('sha256', config().key || 'none').update(today() + ip).digest('hex').slice(0, 24);
}

// 한 번 쓰기. 한도를 넘으면 오류, 아니면 되돌리는 함수를 준다
async function spend(kind, req) {
  const mine = `studio:${today()}:${kind}:${person(req)}`, all = `studio:${today()}:${kind}:all`;
  if (await add(mine, 1) > LIMITS[kind].person) {
    await add(mine, -1);
    throw new Say('오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 쓸 수 있어요.', 'limit');
  }
  if (await add(all, 1) > LIMITS[kind].total) {
    await add(all, -1); await add(mine, -1);
    throw new Say('오늘 준비된 횟수가 모두 찼어요. 내일 다시 열려요.', 'limit');
  }
  return async code => { // 입력 문제는 둘 다, 구글 쪽 문제는 개인 횟수만 돌려준다
    if (code === 'input' || code === 'busy') await add(mine, -1);
    if (code === 'input') await add(all, -1);
  };
}

const send = (res, status, data) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
};

// 허락된 사이트인지 확인. 여기서 끝낼 요청이면 false
function allow(req, res, method) {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (!ORIGINS.includes(origin)) return send(res, 403, { error: '이승미 포트폴리오 사이트에서만 쓸 수 있어요.', code: 'forbidden' }), false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', method);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
    res.statusCode = 204; res.end();
    return false;
  }
  if (req.method !== method) return send(res, 405, { error: 'method', code: 'forbidden' }), false;
  return true;
}

const STATUS = { input: 400, limit: 429, busy: 503 };
const run = (kind, work) => async (req, res) => {
  if (!allow(req, res, 'POST')) return;
  const signal = AbortSignal.timeout(270 * 1000); // Vercel이 끊기 전에 먼저 멈추고 안내한다
  let refund;
  try {
    let body;
    try { body = req.body; } catch {}
    if (!body || typeof body !== 'object') throw new Say('요청을 읽지 못했어요.', 'input');
    if (!config().key) throw new Say('지금은 Gemini가 연결되어 있지 않아요.', 'busy');
    refund = await spend(kind, req);
    send(res, 200, await work(body, signal));
  } catch (e) {
    const known = e instanceof Say, code = known ? e.code : signal.aborted ? 'busy' : 'failed';
    console.error(`[${kind}] ${code}: ${e.message}`);
    if (refund) await refund(code).catch(() => {});
    send(res, STATUS[code] || 500, { error: known ? e.message : '잠시 문제가 생겼어요.', code });
  }
};

module.exports = { allow, send, run };
