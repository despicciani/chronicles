const http = require('node:http');
const path = require('node:path');
const {setTimeout: sleep} = require('node:timers/promises');

function request(port, method, route, timeout, headers={}) {
  return new Promise(resolve => {
    let settled = false;
    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      finish({kind:'timeout'});
      req.destroy();
    }, timeout);
    const req = http.request({host:'127.0.0.1', port, method, path:route, agent:false, headers}, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) {
          finish({kind:'occupied'});
          res.destroy();
        }
      });
      res.on('error', () => finish({kind:'occupied'}));
      res.on('aborted', () => finish({kind:'occupied'}));
      res.on('end', () => {
        if (res.statusCode !== 200) return finish({kind:'occupied'});
        try { finish({kind:'reply', data:JSON.parse(body)}); }
        catch { finish({kind:'occupied'}); }
      });
    });
    req.on('error', err => finish({kind:err.code==='ECONNREFUSED'?'free':'occupied'}));
    req.end();
  });
}

async function inspect(port, timeout=1500) {
  const result = await request(port,'GET','/api/health',timeout);
  if (result.kind !== 'reply') return result;
  const data = result.data;
  if (data?.ok !== true || data.port !== port || !Number.isSafeInteger(data.pid) || data.pid<=0 ||
      !Number.isSafeInteger(data.clients) || data.clients<0 ||
      typeof data.version !== 'string' || !/^\d+\.\d+\.\d+-vigilia\.\d+$/.test(data.version) ||
      typeof data.campaignId !== 'string' || !data.campaignId ||
      typeof data.distDir !== 'string' || !path.isAbsolute(data.distDir)) return {kind:'occupied'};
  return {kind:'chronicles',data};
}

function plan(probe, version, distDir, packaged) {
  if (probe.kind !== 'chronicles') return probe.kind;
  const server = probe.data;
  const samePath = path.resolve(server.distDir).toLowerCase() === path.resolve(distDir).toLowerCase();
  if (server.version===version && samePath && !packaged) return 'reuse';
  if (server.clients>0 || server.roomOpen) return 'active';
  return 'replace';
}

async function shutdown(port, pid, idleOnly=false) {
  const probe = await inspect(port);
  if (probe.kind !== 'chronicles' || probe.data.pid !== pid) return false;
  if (idleOnly && (probe.data.clients || probe.data.roomOpen)) return false;
  const result = await request(port,'POST','/api/internal-shutdown',22000,
    {'x-chronicles-pid':String(pid),'x-chronicles-idle':idleOnly?'1':'0'});
  return result.kind==='reply' && result.data?.ok===true;
}

async function waitForFree(port, ms=3500) {
  const deadline = Date.now()+ms;
  do {
    if ((await inspect(port,600)).kind==='free') return true;
    await sleep(120);
  } while (Date.now()<deadline);
  return false;
}

async function waitForReady({port, version, instance, child, timeout=60000}) {
  const deadline = Date.now()+timeout;
  do {
    if (child.spawnError || child.exitCode!=null || child.signalCode!=null)
      return {kind:'failed',code:child.exitCode};
    const result = await inspect(port,1000);
    if (result.kind==='chronicles') {
      if (result.data.version!==version || result.data.instance!==instance) return {kind:'occupied'};
      return result;
    }
    if (result.kind==='occupied') return result;
    await sleep(150);
  } while (Date.now()<deadline);
  return {kind:'timeout'};
}

module.exports={inspect,plan,shutdown,waitForFree,waitForReady};
