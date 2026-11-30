// fix-19 CDP 诊断探针：连接 Electron remote debugging (9222)，在 renderer 页面执行 JS 并回传结果
// 用法：node cdp-probe.mjs <表达式文件.js> [等待毫秒]
// 表达式文件内容是一个 JS 表达式（通常为 IIFE），返回值经 returnByValue 取回
import http from 'node:http'
import crypto from 'node:crypto'

const EXPR_FILE = process.argv[2]
const WAIT_MS = Number(process.argv[3] || 0)
if (!EXPR_FILE) { console.error('usage: node cdp-probe.mjs <expr-file> [waitMs]'); process.exit(1) }
const expr = (await import('node:fs')).readFileSync(EXPR_FILE, 'utf8')

// ---------- 1. 拿 renderer target ----------
const targets = await new Promise((resolve, reject) => {
  http.get('http://127.0.0.1:9222/json/list', (res) => {
    let d = ''; res.on('data', (c) => d += c); res.on('end', () => resolve(JSON.parse(d)))
  }).on('error', reject)
})
const page = targets.find((t) => t.type === 'page' && t.url.includes('5173'))
if (!page) { console.error('未找到 renderer 页面 target'); process.exit(1) }
const wsUrl = page.webSocketDebuggerUrl

// ---------- 2. 最小 WebSocket 客户端 ----------
const key = crypto.randomBytes(16).toString('base64')
const sock = await new Promise((resolve, reject) => {
  const u = new URL(wsUrl)
  const req = http.request({
    hostname: u.hostname, port: u.port, path: u.pathname,
    headers: {
      Connection: 'Upgrade', Upgrade: 'websocket',
      'Sec-WebSocket-Key': key, 'Sec-WebSocket-Version': '13'
    }
  })
  req.on('upgrade', (res, socket) => resolve(socket))
  req.on('error', reject)
  req.end()
})

let buf = Buffer.alloc(0)
const pending = new Map()
let msgId = 0
const frameQueue = []

function parseFrames() {
  while (true) {
    if (buf.length < 2) return
    const b0 = buf[0], b1 = buf[1]
    const fin = (b0 & 0x80) !== 0
    const opcode = b0 & 0x0f
    let len = b1 & 0x7f
    let off = 2
    if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4 }
    else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10 }
    if (buf.length < off + len) return
    const payload = buf.subarray(off, off + len)
    buf = buf.subarray(off + len)
    if (opcode === 9) { sendFrame(10, payload); continue } // ping -> pong
    if (opcode === 8) { sock.end(); continue }             // close
    frameQueue.push({ fin, opcode, payload })
    if (fin) {
      const text = Buffer.concat(frameQueue.map((f) => f.payload)).toString('utf8')
      frameQueue.length = 0
      try {
        const msg = JSON.parse(text)
        if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
      } catch { /* 非 JSON 忽略 */ }
    }
  }
}
function sendFrame(opcode, payload) {
  const mask = crypto.randomBytes(4)
  const masked = Buffer.from(payload)
  for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i % 4]
  let header
  const len = masked.length
  if (len < 126) header = Buffer.from([0x80 | opcode, 0x80 | len])
  else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 0x80 | 126; header.writeUInt16BE(len, 2) }
  else { header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 0x80 | 127; header.writeBigUInt64BE(BigInt(len), 2) }
  sock.write(Buffer.concat([header, mask, masked]))
}
sock.on('data', (d) => { buf = Buffer.concat([buf, d]); parseFrames() })
sock.on('error', (e) => console.error('socket error:', e.message))

function rpc(method, params) {
  const id = ++msgId
  return new Promise((resolve) => {
    pending.set(id, resolve)
    sendFrame(1, Buffer.from(JSON.stringify({ id, method, params })))
  })
}

// ---------- 3. 执行表达式 ----------
await rpc('Runtime.enable', {})
if (process.env.BRING_FRONT === '1') {
  await rpc('Page.enable', {})
  await rpc('Page.bringToFront', {})
  await new Promise((r) => setTimeout(r, 300))
}
if (WAIT_MS > 0) await new Promise((r) => setTimeout(r, WAIT_MS))
const r = await rpc('Runtime.evaluate', {
  expression: expr,
  returnByValue: true,
  awaitPromise: true,
  userGesture: true
})
if (r.result?.exceptionDetails) {
  console.log('EXCEPTION: ' + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails, null, 1).slice(0, 2000))
} else {
  const v = r.result?.result?.value
  console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 1))
}
sock.end()
process.exit(0)
