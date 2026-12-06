const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');
const { SignJWT, jwtVerify } = require('jose');

function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase environment variables belum dikonfigurasi.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.end(JSON.stringify(body));
}
function method(req, res, allowed) {
  if (!allowed.includes(req.method)) { json(res, 405, { error: 'Method tidak diizinkan.' }); return false; }
  return true;
}
function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET wajib diisi minimal 32 karakter.');
  return new TextEncoder().encode(s);
}
async function makeToken(user) {
  return new SignJWT({ username: user.username }).setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id).setIssuedAt().setExpirationTime('7d').sign(secret());
}
async function auth(req) {
  const raw = req.headers.authorization || '';
  const token = raw.startsWith('Bearer ') ? raw.slice(7) : '';
  if (!token) throw new Error('AUTH_REQUIRED');
  const { payload } = await jwtVerify(token, secret());
  return { id: payload.sub, username: payload.username };
}
async function botAuth(req) {
  const expected = process.env.BOT_API_KEY;
  if (!expected || req.headers['x-bot-api-key'] !== expected) throw new Error('BOT_UNAUTHORIZED');
}
function cleanUsername(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_]{3,20}$/.test(value);
}
function checkBoard(board) {
  if (!Array.isArray(board) || board.length !== 9 || board.some(x => ![null, 'X', 'O'].includes(x))) return null;
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const l of lines) if (board[l[0]] && board[l[0]] === board[l[1]] && board[l[1]] === board[l[2]]) return board[l[0]];
  return board.every(Boolean) ? 'draw' : null;
}
function aiMove(board, level) {
  const available = board.map((v,i) => v === null ? i : -1).filter(i => i >= 0);
  if (!available.length) return null;
  const winner = b => checkBoard(b);
  const winIn = p => {
    for (const i of available) { const b = [...board]; b[i] = p; if (winner(b) === p) return i; }
    return null;
  };
  if (level === 'easy') return available[0];
  let m = winIn('O'); if (m !== null) return m;
  m = winIn('X'); if (m !== null) return m;
  if (level === 'normal') {
    if (board[4] === null) return 4;
    const corners = [0,2,6,8].filter(i => board[i] === null);
    if (corners.length) return corners[0];
    return available[0];
  }
  function mm(b, p, depth=0) {
    const r = winner(b);
    if (r === 'O') return {score: 10-depth};
    if (r === 'X') return {score: depth-10};
    if (r === 'draw') return {score: 0};
    const opts=[];
    for (let i=0;i<9;i++) if (b[i]===null) { b[i]=p; const v=mm(b,p==='O'?'X':'O',depth+1); b[i]=null; opts.push({i,score:v.score}); }
    return p==='O' ? opts.reduce((a,x)=>x.score>a.score?x:a) : opts.reduce((a,x)=>x.score<a.score?x:a);
  }
  return mm([...board], 'O').i;
}
module.exports = { db, json, method, auth, botAuth, bcrypt, makeToken, cleanUsername, checkBoard, aiMove };
