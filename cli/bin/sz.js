#!/usr/bin/env node
/* Dependency-free pilot CLI. It intentionally supports only onboarding and telemetry. */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const readline = require('node:readline/promises');

const root = process.cwd();
const configDir = path.join(root, '.silizap');
const configFile = path.join(configDir, 'project.json');
const tokenFile = path.join(os.homedir(), '.silizap', 'credentials.json');
const api = (process.env.SZ_API_URL || 'http://127.0.0.1:8000/api/v2').replace(/\/$/, '');
const json = process.argv.includes('--json');
const args = process.argv.slice(2).filter((value) => value !== '--json');

function output(value) {
  if (json) console.log(JSON.stringify(value, null, 2));
  else if (typeof value === 'string') console.log(value);
  else console.log(JSON.stringify(value, null, 2));
}
function fail(message, code = 1) { if (json) output({ success: false, code, message }); else console.error(`错误：${message}`); process.exitCode = code; }
function readJson(file, fallback = {}) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 }); }
async function request(endpoint, options = {}) {
  const headers = { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  const response = await fetch(`${api}${endpoint}`, { ...options, headers });
  const text = await response.text(); let body;
  try { body = JSON.parse(text); } catch { body = { message: text }; }
  if (!response.ok || (body && body.code && body.code !== 200)) {
    const error = new Error(body.msg || body.message || `HTTP ${response.status}`); error.body = body; error.status = response.status; throw error;
  }
  return body.data === undefined ? body : body.data;
}
function loadProject() { const project = readJson(configFile, null); if (!project) throw new Error('当前目录尚未初始化，请先运行 sz init'); return project; }
function loadDeviceToken() { const project = loadProject(); return process.env.SZ_DEVICE_TOKEN || readJson(tokenFile, {}).devices?.[project.task]; }

async function init() {
  const taskIndex = args.indexOf('--task');
  const task = (taskIndex >= 0 ? args[taskIndex + 1] : args[1]) || process.env.SZ_TASK_ID;
  if (!task) throw new Error('请提供任务编号：sz init --task <任务编号>');
  const requestId = crypto.randomUUID();
  if (!/^[0-9a-f-]{36}$/i.test(task)) throw new Error('任务编号必须是 UUID');
  writeJson(configFile, { api, task, request_id: requestId, state: 'BOUND', created_at: new Date().toISOString() });
  output({ success: true, task, state: 'BOUND', next: '运行 sz pair <网页显示的配对码>' });
}
async function pair() {
  const project = loadProject(); const code = args[1] || process.env.SZ_PAIR_CODE;
  if (!code) throw new Error('请使用平台显示的一次性配对码：sz pair <配对码>');
  const credentials = readJson(tokenFile, { devices: {}, pending: {} }); credentials.devices ||= {}; credentials.pending ||= {};
  const prior = credentials.pending[project.task];
  const token = prior?.token || crypto.randomBytes(32).toString('hex');
  const pairingCode = prior?.code || code;
  const digest = crypto.createHash('sha256').update(token).digest('hex');
  credentials.pending[project.task] = { token, code: pairingCode }; writeJson(tokenFile, credentials);
  const data = await request('/pair', { method: 'POST', body: JSON.stringify({ task: project.task, digest, code: pairingCode }) });
  credentials.devices[project.task] = token; delete credentials.pending[project.task]; writeJson(tokenFile, credentials);
  writeJson(configFile, { ...project, state: 'PENDING_APPROVAL' }); output({ success: true, task: data.task, pairing_code: pairingCode, expires: data.expires, next: '在已登录的平台任务页核对配对码并批准后，设备或采集程序才可以上报' });
}
async function provision() {
  const project = loadProject(); const token = loadDeviceToken();
  if (!token) throw new Error('请先运行 sz pair 并在平台批准设备');
  const index = args.indexOf('--serial');
  const serial = (index >= 0 ? args[index + 1] : args[1]) || process.env.SZ_DEVICE_SERIAL;
  if (!serial) throw new Error('请提供设备序列号：sz provision --serial <IMEI或MAC>');
  const data = await request(`/tasks/${project.task}/provision`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ serial_number: serial })
  });
  writeJson(configFile, { ...project, state: 'PROVISIONED', serial_number: serial, mqtt: data.mqtt, product_id: data.product_id });
  output(data);
}async function telemetry() {
  const token = loadDeviceToken(); if (!token) throw new Error('当前工程没有设备凭据，请先完成 sz pair');
  const payload = JSON.parse(args[1] || process.env.SZ_TELEMETRY || '{}');
  const message = { message_id: crypto.randomUUID().replaceAll('-', ''), data: payload };
  const data = await request('/telemetry', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(message) }); output(data);
}
async function status() { const project = loadProject(); const token = loadDeviceToken(); if (!token) throw new Error('先在平台确认配对，再查询设备状态'); const data = await request(`/device-status/${project.task}`, { headers: { Authorization: `Bearer ${token}` } }); output(data); }
async function doctor() { const project = loadProject(); const token = loadDeviceToken(); let result = { task: project.task, api, config: true, credential: Boolean(token) }; try { result.task_status = token ? await request(`/device-status/${project.task}`, { headers: { Authorization: `Bearer ${token}` } }) : { next: '在平台确认配对，然后执行 sz status' }; } catch (error) { result.task_error = error.body || error.message; } output(result); }
async function login() { output('首版使用平台网页授权。请先在平台创建 AI 接入任务，再运行 sz init --task <任务编号>。'); }

(async () => {
  try {
    const command = args[0];
    if (command === 'init') await init();
    else if (command === 'pair') await pair();
    else if (command === 'provision') await provision();
    else if (command === 'telemetry') await telemetry();
    else if (command === 'status') await status();
    else if (command === 'doctor') await doctor();
    else if (command === 'login') await login();
    else output('用法：sz init --task <任务编号> | sz pair <配对码> | sz provision --serial <IMEI或MAC> | sz telemetry \'{"temp":26.5}\' | sz status | sz doctor');
  } catch (error) { fail(error.message, error.status || 1); }
})();

