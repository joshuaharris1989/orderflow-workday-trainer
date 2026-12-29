import { getShiftVariant } from './variants.js';

  function getCtx(ctx) {
    const v = (ctx && ctx.V) || (typeof V !== 'undefined' ? V : getShiftVariant(0));
    const st = (ctx && ctx.S) || (typeof S !== 'undefined' ? S : null);
    return { v, st };
  }

  export function evalDockerfile(src) {
    const lines = (src || '').replace(/\r/g, '').split('\n').map(l => l.replace(/#.*$/, '').trim()).filter(Boolean);
    let fromIdx = -1, workdirIdx = -1, copyReqIdx = -1, runInstIdx = -1, copyAppIdx = -1, cmdIdx = -1, badEntrypoint = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (/^FROM\s+python:\S+/i.test(l) && fromIdx === -1) fromIdx = i;
      else if (/^WORKDIR\s+\/\S+/i.test(l) && workdirIdx === -1) workdirIdx = i;
      else if (/^(?:COPY|ADD)\s+/i.test(l)) {
        if (/\brequirements\.txt\b/i.test(l) && copyReqIdx === -1) copyReqIdx = i;
        else if (/\.\s+\.|src\b/i.test(l)) copyAppIdx = i;
      } else if (/^RUN\s+.*(?:python3?\s+-m\s+)?pip3?\s+install\b.*-r\s+(?:\.\/)?requirements\.txt/i.test(l)) {
        if (runInstIdx === -1) runInstIdx = i;
      } else if (/^(?:CMD|ENTRYPOINT)\s+/i.test(l)) {
        if (/(?:python3?|flask|gunicorn|uvicorn)/i.test(l)) {
          if (/\bapp\.py\b/i.test(l) && !/src\/routes\.py/i.test(l)) badEntrypoint = true;
          else cmdIdx = i;
        }
      }
    }
    const reasons = [];
    if (fromIdx === -1) reasons.push('FROM python:3.12-slim base image missing');
    if (workdirIdx === -1 || workdirIdx < fromIdx) reasons.push('WORKDIR /app missing (set after FROM)');
    if (copyReqIdx === -1) reasons.push('COPY requirements.txt . missing (copy requirements.txt separately before pip install for Docker layer caching)');
    if (runInstIdx === -1) reasons.push('RUN pip install -r requirements.txt missing');
    else if (copyReqIdx !== -1 && runInstIdx < copyReqIdx) reasons.push('COPY requirements.txt . must run BEFORE RUN pip install');
    if (copyAppIdx === -1) reasons.push('COPY . . (to copy app source code after pip install) missing');
    else if (runInstIdx !== -1 && copyAppIdx < runInstIdx) reasons.push('Place COPY . . AFTER RUN pip install so code edits do not bust your pip cache');
    if (badEntrypoint) reasons.push('CMD points to app.py (from the example) — this repo entrypoint is src/routes.py!');
    else if (cmdIdx === -1) reasons.push('CMD ["python", "src/routes.py"] (or flask/gunicorn/uvicorn start command) missing');
    return {
      ok: reasons.length === 0,
      hasFrom: fromIdx !== -1,
      hasWorkdir: workdirIdx !== -1 && workdirIdx > fromIdx,
      hasInstall: copyReqIdx !== -1 && runInstIdx > copyReqIdx,
      hasCopyApp: copyAppIdx !== -1 && (runInstIdx === -1 || copyAppIdx > runInstIdx),
      hasCmd: cmdIdx !== -1 && !badEntrypoint,
      reasons
    };
  }

  export function evalBlankJsonOrder(src, ctx) {
    const { v } = getCtx(ctx);
    const raw = (src || '').trim();
    if (!raw) return { ok: false, errors: ['Body is empty — write a JSON object with order_id and customer { id, email }.'] };
    let d;
    try { d = JSON.parse(raw); }
    catch (e) { return { ok: false, errors: ['Invalid JSON syntax: ' + e.message] }; }
    const errors = [];
    if (!d || typeof d !== 'object' || Array.isArray(d)) errors.push('Top-level payload must be a JSON object { ... }');
    else {
      if (typeof d.order_id !== 'string' || !d.order_id.trim()) errors.push('order_id must be a non-empty string (e.g. "' + v.api.freshOrderId + '")');
      const c = d.customer;
      if (!c || typeof c !== 'object' || Array.isArray(c)) errors.push('customer must be a nested JSON object { "id": ..., "email": "..." }');
      else {
        if (!Number.isInteger(c.id)) errors.push('customer.id must be an integer (no quotes)');
        if (typeof c.email !== 'string' || !c.email.includes('@')) errors.push('customer.email must be a valid email string');
      }
    }
    return { ok: errors.length === 0, errors, data: d };
  }

  export function evalCompose(src, opts) {
    const { v } = getCtx(opts);
    const clean = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const lines = clean.split('\n');
    const svcName = (opts && opts.service) || 'api-service';
    const dp = (opts && opts.port) || v.docker.port;
    const df = (opts && opts.freePort) || v.docker.freePort;
    const de = (opts && opts.env) || v.docker.env;

    // Require target service nested strictly under top-level services:
    const servicesIdx = lines.findIndex(l => /^services\s*:\s*$/.test(l));
    if (servicesIdx === -1) return { ok: false, hp: 0, reasons: ['top-level services: block missing'] };
    let svcIdx = -1;
    const svcRx = new RegExp(`^([ \\t]+)${svcName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*$`);
    for (let i = servicesIdx + 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const ind = (lines[i].match(/^([ \t]*)/) || ['', ''])[1].length;
      if (ind === 0) break;
      if (svcRx.test(lines[i])) { svcIdx = i; break; }
    }
    if (svcIdx === -1) return { ok: false, hp: 0, reasons: [`${svcName} missing under services:`] };

    const svcIndent = (lines[svcIdx].match(/^([ \t]*)/) || ['', ''])[1].length;
    const svcLines = [];
    for (let i = svcIdx + 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const ind = (lines[i].match(/^([ \t]*)/) || ['', ''])[1].length;
      if (ind <= svcIndent) break;
      svcLines.push(lines[i]);
    }

    // Parse ALL ports under api-service (block list, zero-indent YAML list, flow array, IPv4/IPv6 host-bound, /tcp only, or long syntax)
    let badUdp = false;
    const parsePortSpec = spec => {
      const cleaned = spec.trim().replace(/^["']|["']$/g, '');
      if (/\/udp$/i.test(cleaned)) { badUdp = true; return null; }
      const s = cleaned.replace(/\/tcp$/i, '');
      const m = s.match(/^(?:(?:\[[^\]]+\]|(?:\d{1,3}\.){3}\d{1,3}|::):)?(\d+):(\d+)$/);
      return m ? [Number(m[1]), Number(m[2])] : null;
    };
    const ports = [];
    const pi = svcLines.findIndex(l => /^([ \t]*)ports\s*:/.test(l));
    if (pi !== -1) {
      const pLine = svcLines[pi];
      const flowM = pLine.match(/ports\s*:\s*\[([^\]]+)\]/);
      if (flowM) {
        for (const item of flowM[1].split(',')) {
          const pair = parsePortSpec(item);
          if (pair) ports.push(pair);
        }
      } else {
        const pInd = (pLine.match(/^([ \t]*)/) || ['', ''])[1].length;
        let longPub = 0, longTgt = 0, longProto = 'tcp';
        const flushLong = () => {
          if (longPub && longTgt) {
            if (longProto === 'udp') badUdp = true;
            else ports.push([longPub, longTgt]);
            longPub = 0; longTgt = 0; longProto = 'tcp';
          }
        };
        for (let i = pi + 1; i < svcLines.length; i++) {
          const line = svcLines[i];
          const ind = (line.match(/^([ \t]*)/) || ['', ''])[1].length;
          const isSeq = /^\s*-\s+/.test(line);
          if (ind < pInd || (ind === pInd && !isSeq)) break;
          if (isSeq) flushLong();
          const lm = line.match(/^\s*-\s*(.+)$/);
          if (lm) {
            const pair = parsePortSpec(lm[1]);
            if (pair) { ports.push(pair); continue; }
          }
          const pubM = line.match(/^\s*-?\s*published\s*:\s*["']?(\d+)["']?/);
          const tgtM = line.match(/^\s*-?\s*target\s*:\s*["']?(\d+)["']?/);
          const proM = line.match(/^\s*-?\s*protocol\s*:\s*["']?(tcp|udp)["']?/i);
          if (pubM) longPub = Number(pubM[1]);
          if (tgtM) longTgt = Number(tgtM[1]);
          if (proM) longProto = proM[1].toLowerCase();
        }
        flushLong();
      }
    }

    const busyClash = ports.some(([h]) => h === dp);
    const goodPort = ports.find(([h, c]) => c === dp && h >= 1024 && h <= 65535 && h !== dp);
    const hp = goodPort ? goodPort[0] : (ports[0] ? ports[0][0] : 0);
    const cp = goodPort ? goodPort[1] : (ports[0] ? ports[0][1] : 0);

    // Parse environment: OR env_file: block inside service (block map, block/zero-indent list, flow array, flow map, or .env file)
    const cleanVal = raw => {
      const v = (raw || '').replace(/^["']|["']$/g, '').trim();
      if (!v || /^(?:null|~)$/i.test(v)) return '';
      return v;
    };
    let tok = '';
    const ei = svcLines.findIndex(l => /^([ \t]*)environment\s*:/.test(l));
    if (ei !== -1) {
      const eLine = svcLines[ei];
      const flowArr = eLine.match(/environment\s*:\s*\[([^\]]+)\]/);
      const flowObj = eLine.match(/environment\s*:\s*\{([^}]+)\}/);
      const rxEq = new RegExp(`^["']?${de}\\s*=\\s*(.+?)["']?$`);
      const rxCol = new RegExp(`^["']?${de}["']?\\s*:\\s*(.+?)$`);
      if (flowArr) {
        for (const item of flowArr[1].split(',')) {
          const m = item.trim().match(rxEq);
          if (m) { const v = cleanVal(m[1]); if (v) { tok = v; break; } }
        }
      } else if (flowObj) {
        for (const item of flowObj[1].split(',')) {
          const m = item.trim().match(rxCol);
          if (m) { const v = cleanVal(m[1]); if (v) { tok = v; break; } }
        }
      } else if (/^([ \t]*)environment\s*:\s*$/.test(eLine)) {
        const eInd = (eLine.match(/^([ \t]*)/) || ['', ''])[1].length;
        const rxMap = new RegExp(`^\\s+${de}\\s*:\\s*(.+?)\\s*$`);
        const rxList = new RegExp(`^\\s*-\\s*["']?${de}\\s*=\\s*(.+?)["']?\\s*$`);
        for (let i = ei + 1; i < svcLines.length; i++) {
          const line = svcLines[i];
          const ind = (line.match(/^([ \t]*)/) || ['', ''])[1].length;
          const isSeq = /^\s*-\s+/.test(line);
          if (ind < eInd || (ind === eInd && !isSeq)) break;
          const m1 = line.match(rxMap), m2 = line.match(rxList);
          const v = cleanVal(m1 ? m1[1] : m2 ? m2[1] : '');
          if (v) { tok = v; break; }
        }
      }
    }
    if (!tok) {
      const efi = svcLines.findIndex(l => /^([ \t]*)env_file\s*:/.test(l));
      if (efi !== -1) {
        const efLine = svcLines[efi];
        if (/env_file\s*:\s*\[?["']?(?:\.\/)?\.env(?:\.example)?["']?\]?/.test(efLine)) tok = '.env';
        else {
          const efInd = (efLine.match(/^([ \t]*)/) || ['', ''])[1].length;
          for (let i = efi + 1; i < svcLines.length; i++) {
            const line = svcLines[i];
            const ind = (line.match(/^([ \t]*)/) || ['', ''])[1].length;
            const isSeq = /^\s*-\s+/.test(line);
            if (ind < efInd || (ind === efInd && !isSeq)) break;
            if (/^\s*-\s*["']?(?:\.\/)?\.env(?:\.example)?["']?\s*$/.test(line)) { tok = '.env'; break; }
          }
        }
      }
    }

    const reasons = [];
    if (badUdp) reasons.push('HTTP API requires TCP (remove /udp protocol suffix)');
    else if (!ports.length) reasons.push(`no HOST:CONTAINER port found under ${svcName}.ports:`);
    else if (busyClash) reasons.push(`host port ${dp} is busy (replace with ${df}:${dp})`);
    else if (!goodPort && cp !== dp) reasons.push(`keep container port :${dp} on the right`);
    else if (!goodPort) reasons.push(`host port must be 1024-65535 (not ${dp})`);
    if (!tok) reasons.push(`nonempty ${de} missing under ${svcName}.environment: (or env_file: [.env])`);
    return { ok: reasons.length === 0, hp, reasons };
  }

  // Real In-Memory Relational SQL Engine (Pure JS: recursive WHERE with parens, NOT, ILIKE, LOWER/UPPER, reversed comparisons; INNER/LEFT/comma JOIN with full ON predicates; single/multi WITH CTEs; subqueries; DISTINCT ON with leftmost ORDER BY check; ROW_NUMBER/RANK/DENSE_RANK; GROUP BY/HAVING; ORDER BY; LIMIT; BEGIN [TRANSACTION]...ROLLBACK; UPDATE)
  export function evalWhereClause(row, expr, defaultTbl) {
    const getVal = ident => {
      const fnM = ident.trim().match(/^(lower|upper|trim)\s*\(\s*([^)]+)\s*\)$/i);
      if (fnM) {
        const inner = getVal(fnM[2]);
        if (inner === null || inner === undefined) return inner;
        const s = String(inner);
        return fnM[1].toLowerCase() === 'lower' ? s.toLowerCase() : fnM[1].toLowerCase() === 'upper' ? s.toUpperCase() : s.trim();
      }
      const parts = ident.trim().toLowerCase().split('.');
      if (parts.length === 2) {
        if (row[parts[0] + '.' + parts[1]] !== undefined) return row[parts[0] + '.' + parts[1]];
        if (row[parts[1]] !== undefined) return row[parts[1]];
      }
      const k = parts[parts.length - 1];
      if (row[k] !== undefined) return row[k];
      if (defaultTbl && row[defaultTbl + '.' + k] !== undefined) return row[defaultTbl + '.' + k];
      return undefined;
    };
    const parseTerm = raw => {
      const v = raw.trim();
      const fnLit = v.match(/^(lower|upper|trim)\s*\(\s*(['"])([\s\S]*)\2\s*\)$/i);
      if (fnLit) {
        const s = fnLit[3];
        return fnLit[1].toLowerCase() === 'lower' ? s.toLowerCase() : fnLit[1].toLowerCase() === 'upper' ? s.toUpperCase() : s.trim();
      }
      if (/^null$/i.test(v)) return null;
      if (/^true$/i.test(v)) return true;
      if (/^false$/i.test(v)) return false;
      if (/^'[^']*'$|^"[^"]*"$/.test(v)) return v.slice(1, -1);
      if (/^-?\d+(?:\.\d+)?$/.test(v)) return Number(v);
      return getVal(v);
    };
    const splitTopLevel = (str, kw) => {
      const out = [];
      let depth = 0, inQ = '', start = 0;
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (inQ) { if (ch === inQ && str[i - 1] !== '\\') inQ = ''; continue; }
        if (ch === "'" || ch === '"') { inQ = ch; continue; }
        if (ch === '(') { depth++; continue; }
        if (ch === ')') { depth = Math.max(0, depth - 1); continue; }
        if (depth === 0) {
          const rest = str.slice(i);
          const m = rest.match(new RegExp(`^\\s+${kw}\\s+`, 'i'));
          if (m && i > start) {
            out.push(str.slice(start, i).trim());
            i += m[0].length - 1;
            start = i + 1;
          }
        }
      }
      out.push(str.slice(start).trim());
      return out;
    };
    const stripOuterParens = s => {
      let cur = s.trim();
      while (cur.startsWith('(') && cur.endsWith(')')) {
        let d = 0, inQ = '', wraps = true;
        for (let i = 0; i < cur.length; i++) {
          const ch = cur[i];
          if (inQ) { if (ch === inQ && cur[i - 1] !== '\\') inQ = ''; continue; }
          if (ch === "'" || ch === '"') { inQ = ch; continue; }
          if (ch === '(') d++;
          else if (ch === ')') { d--; if (d === 0 && i < cur.length - 1) { wraps = false; break; } }
        }
        if (!wraps) break;
        cur = cur.slice(1, -1).trim();
      }
      return cur;
    };
    const evalNode = nodeStr => {
      const s = stripOuterParens(nodeStr);
      const orParts = splitTopLevel(s, 'or');
      if (orParts.length > 1) return orParts.some(evalNode);
      const andParts = splitTopLevel(s, 'and');
      if (andParts.length > 1) return andParts.every(evalNode);
      if (/^not\s+/i.test(s)) return !evalNode(s.slice(s.search(/\s+/) + 1));
      let m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s+is\s+(not\s+)?null$/i);
      if (m) { const v = getVal(m[1]); return m[2] ? v !== null && v !== undefined : v === null || v === undefined; }
      m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s+is\s+(not\s+)?(true|false)$/i);
      if (m) {
        const v = Boolean(getVal(m[1]));
        const target = m[3].toLowerCase() === 'true';
        return m[2] ? v !== target : v === target;
      }
      m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s+(not\s+)?in\s*\(([^)]+)\)$/i);
      if (m) { const v = getVal(m[1]); const set = m[3].split(',').map(parseTerm); const has = set.includes(v); return m[2] ? !has : has; }
      m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s+(not\s+)?i?like\s+('[^']*'|"[^"]*")$/i);
      if (m) {
        const v = String(getVal(m[1]) ?? ''), pat = m[3].slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
        const hit = new RegExp('^' + pat + '$', 'i').test(v);
        return m[2] ? !hit : hit;
      }
      // Binary comparison supporting identifier OR literal on either side (plus SQLite 0/1 boolean coercion)
      const cmpM = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|'[^']*'|"[^"]*"|-?\d+(?:\.\d+)?|[a-z_][a-z0-9_.]*)\s*(=|!=|<>|<=|>=|<|>)\s*(.+)$/i);
      if (cmpM) {
        let lhs = parseTerm(cmpM[1]), op = cmpM[2], rhs = parseTerm(cmpM[3]);
        if (lhs === null || lhs === undefined || rhs === null || rhs === undefined) return false;
        if (typeof lhs === 'boolean' && (rhs === 0 || rhs === 1)) rhs = Boolean(rhs);
        if (typeof rhs === 'boolean' && (lhs === 0 || lhs === 1)) lhs = Boolean(lhs);
        if (op === '=') return lhs === rhs;
        if (op === '!=' || op === '<>') return lhs !== rhs;
        if (op === '<') return lhs < rhs;
        if (op === '<=') return lhs <= rhs;
        if (op === '>') return lhs > rhs;
        return lhs >= rhs;
      }
      // Bare boolean column (e.g., WHERE locked / WHERE NOT u.locked)
      if (/^[a-z_][a-z0-9_.]*$/i.test(s)) {
        const bv = getVal(s);
        if (typeof bv === 'boolean') return bv;
      }
      throw new Error(`Unsupported WHERE expression: "${s}"`);
    };
    return evalNode(expr);
  }

  function findMatchingParen(str, openPos) {
    let depth = 0, inQ = '';
    for (let i = openPos; i < str.length; i++) {
      const ch = str[i];
      if (inQ) { if (ch === inQ && str[i - 1] !== '\\') inQ = ''; continue; }
      if (ch === "'" || ch === '"') { inQ = ch; continue; }
      if (ch === '(') depth++;
      else if (ch === ')') { depth--; if (depth === 0) return i; }
    }
    return -1;
  }

  export function evalSQL(rawSql, customTables, ctx) {
    const { v, st } = getCtx(ctx);
    const defaultTables = st && st.sql ? { users: st.sql.users, subscriptions: st.sql.subs, orders: st.sql.orders } : {};
    const db = { ...(customTables || defaultTables) };
    let q = (rawSql || '').replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const tx = /^begin(?:\s+transaction)?\b[\s\S]*\brollback(?:\s+transaction)?\s*;?$/i.test(q);
    if (tx) q = q.replace(/^begin(?:\s+transaction)?\s*;?/i, '').replace(/\brollback(?:\s+transaction)?\s*;?$/i, '').trim();
    q = q.replace(/;+\s*$/, '').trim();
    if (!q) return { kind: 'err', msg: 'Enter a SELECT or UPDATE query.' };

    // Support single and multi-CTE queries: WITH a AS (...), b AS (...) SELECT ...
    if (/^with\b/i.test(q)) {
      let pos = q.match(/^with\s+/i)[0].length;
      while (pos < q.length) {
        const head = q.slice(pos).match(/^([a-z_][a-z0-9_]*)\s+as\s*\(/i);
        if (!head) return { kind: 'err', msg: '✗ Invalid CTE syntax. Expected WITH name AS (SELECT ...) SELECT ...' };
        const cteName = head[1].toLowerCase();
        const openPos = pos + head[0].length - 1;
        const closePos = findMatchingParen(q, openPos);
        if (closePos === -1) return { kind: 'err', msg: '✗ Unclosed parenthesis in WITH CTE.' };
        const innerRes = evalSQL(q.slice(openPos + 1, closePos).trim(), db, ctx);
        if (innerRes.kind !== 'select') return { kind: 'err', msg: '✗ CTE inner query error: ' + (innerRes.msg || 'invalid SELECT') };
        db[cteName] = innerRes.rows;
        pos = closePos + 1;
        const sep = q.slice(pos).match(/^\s*,\s*/);
        if (sep) { pos += sep[0].length; continue; }
        const outer = q.slice(pos).trim();
        return evalSQL(outer, db, ctx);
      }
    }

    // Support derived-table subquery: SELECT ... FROM (SELECT ...) [AS] alias ... (balanced parens)
    const subHead = q.match(/^select\s+([\s\S]+?)\s+from\s*\(\s*(select\b[\s\S]*)$/i);
    if (subHead) {
      const openPos = q.indexOf('(', q.search(/\bfrom\s*\(/i));
      const closePos = findMatchingParen(q, openPos);
      if (closePos !== -1) {
        const innerSql = q.slice(openPos + 1, closePos).trim();
        const after = q.slice(closePos + 1).trim();
        const alM = after.match(/^(?:as\s+)?([a-z_][a-z0-9_]*)([\s\S]*)$/i);
        if (alM) {
          const innerRes = evalSQL(innerSql, db, ctx);
          if (innerRes.kind !== 'select') return { kind: 'err', msg: '✗ Subquery error: ' + (innerRes.msg || 'invalid SELECT') };
          const subName = alM[1].toLowerCase();
          db[subName] = innerRes.rows;
          return evalSQL(`SELECT ${subHead[1]} FROM ${subName} ${alM[2]}`, db, ctx);
        }
      }
    }

    if (/^select\b/i.test(q)) {
      let distinctOnCol = '';
      let qWork = q;
      const donM = qWork.match(/^select\s+distinct\s+on\s*\(\s*([a-z_][a-z0-9_.]*)\s*\)\s+([\s\S]+)$/i);
      if (donM) {
        distinctOnCol = donM[1].toLowerCase();
        qWork = 'SELECT ' + donM[2];
      }

      const kw = new Set(['inner', 'left', 'right', 'full', 'cross', 'outer', 'join', 'where', 'group', 'having', 'order', 'limit', 'on', 'set', 'returning']);
      const mSel = qWork.match(/^select\s+(distinct\s+)?([\s\S]+?)\s+from\s+(?:public\.)?([a-z_][a-z0-9_]*)([\s\S]*)$/i);
      if (!mSel) return { kind: 'err', msg: '✗ Syntax: SELECT <cols> FROM <table> [JOIN ...] [WHERE ...] [GROUP BY ...] [ORDER BY ...] [LIMIT n]' };
      const isDistinct = !!mSel[1], projRaw = mSel[2].trim(), baseName = mSel[3].toLowerCase();
      let rest = mSel[4];
      let baseAlias = baseName;
      const baseAlM = rest.match(/^\s+(?:as\s+)?([a-z_][a-z0-9_]*)(?=\s|,|$)/i);
      if (baseAlM && !kw.has(baseAlM[1].toLowerCase())) {
        baseAlias = baseAlM[1].toLowerCase();
        rest = rest.slice(baseAlM[0].length);
      }
      if (!db[baseName]) return { kind: 'err', msg: `✗ Unknown table "${baseName}". Available: ${Object.keys(db).join(', ')}.` };

      const prefixRow = (obj, tbl, alias) => {
        const out = {};
        for (const [k, vVal] of Object.entries(obj)) { out[k] = vVal; out[tbl + '.' + k] = vVal; out[alias + '.' + k] = vVal; }
        return out;
      };
      let rows = db[baseName].map(r => prefixRow(r, baseName, baseAlias));
      const tablesUsed = new Set([baseName]);

      // Support ANSI-89 comma joins (aliased OR unaliased — never swallows WHERE/LIMIT/ORDER!)
      const commaTblRx = /^\s*,\s*(?:public\.)?([a-z_][a-z0-9_]*)(?=\s|,|$)/i;
      let cm;
      while ((cm = rest.match(commaTblRx))) {
        const jName = cm[1].toLowerCase();
        rest = rest.slice(cm[0].length);
        let jAlias = jName;
        const jAlM = rest.match(/^\s+(?:as\s+)?([a-z_][a-z0-9_]*)(?=\s|,|$)/i);
        if (jAlM && !kw.has(jAlM[1].toLowerCase())) {
          jAlias = jAlM[1].toLowerCase();
          rest = rest.slice(jAlM[0].length);
        }
        if (!db[jName]) return { kind: 'err', msg: `✗ Unknown table "${jName}".` };
        tablesUsed.add(jName);
        const nextRows = [];
        for (const lr of rows) {
          for (const rrRaw of db[jName]) {
            const rr = prefixRow(rrRaw, jName, jAlias);
            const merged = { ...rr, ...lr };
            for (const [k, vVal] of Object.entries(rr)) { if (k.includes('.')) merged[k] = vVal; else if (merged[k] === undefined) merged[k] = vVal; }
            nextRows.push(merged);
          }
        }
        rows = nextRows;
      }

      // Support chained INNER JOIN / LEFT JOIN with full ON predicate (e.g. ON s.user_id = u.id AND s.status = 'active')
      const joinHeadRx = /^\s+(left(?:\s+outer)?|inner)?\s*join\s+(?:public\.)?([a-z_][a-z0-9_]*)/i;
      let jm;
      while ((jm = rest.match(joinHeadRx))) {
        const joinType = (jm[1] || 'inner').toLowerCase().startsWith('left') ? 'left' : 'inner';
        const jName = jm[2].toLowerCase();
        rest = rest.slice(jm[0].length);
        let jAlias = jName;
        const jAlM = rest.match(/^\s+(?:as\s+)?([a-z_][a-z0-9_]*)(?=\s|$)/i);
        if (jAlM && !kw.has(jAlM[1].toLowerCase())) {
          jAlias = jAlM[1].toLowerCase();
          rest = rest.slice(jAlM[0].length);
        }
        const onStart = rest.match(/^\s+on\s+/i);
        if (!onStart) return { kind: 'err', msg: `✗ JOIN ${jName} requires an ON condition.` };
        rest = rest.slice(onStart[0].length);
        // Scan ON expression up to next top-level JOIN/WHERE/GROUP/HAVING/ORDER/LIMIT
        let depth = 0, inQ = '', endOn = rest.length;
        for (let i = 0; i < rest.length; i++) {
          const ch = rest[i];
          if (inQ) { if (ch === inQ && rest[i - 1] !== '\\') inQ = ''; continue; }
          if (ch === "'" || ch === '"') { inQ = ch; continue; }
          if (ch === '(') { depth++; continue; }
          if (ch === ')') { depth = Math.max(0, depth - 1); continue; }
          if (depth === 0 && /^\s+(?:(?:left(?:\s+outer)?|inner)\s+join|join|where|group\s+by|having|order\s+by|limit)\b/i.test(rest.slice(i))) {
            endOn = i;
            break;
          }
        }
        const onExpr = rest.slice(0, endOn).trim();
        rest = rest.slice(endOn);
        if (!db[jName]) return { kind: 'err', msg: `✗ Unknown joined table "${jName}".` };
        tablesUsed.add(jName);
        const jKeys = db[jName][0] ? Object.keys(db[jName][0]) : [];
        const nextRows = [];
        for (const lr of rows) {
          let matched = false;
          for (const rrRaw of db[jName]) {
            const rr = prefixRow(rrRaw, jName, jAlias);
            const merged = { ...rr, ...lr };
            for (const [k, vVal] of Object.entries(rr)) { if (k.includes('.')) merged[k] = vVal; else if (merged[k] === undefined) merged[k] = vVal; }
            let hit = false;
            try { hit = evalWhereClause(merged, onExpr, jAlias); }
            catch (e) { return { kind: 'err', msg: '✗ JOIN ON error: ' + e.message }; }
            if (hit) { nextRows.push(merged); matched = true; }
          }
          if (!matched && joinType === 'left') {
            const nulls = {};
            jKeys.forEach(k => { nulls[jName + '.' + k] = null; nulls[jAlias + '.' + k] = null; if (lr[k] === undefined) nulls[k] = null; });
            nextRows.push({ ...lr, ...nulls });
          }
        }
        rows = nextRows;
      }

      const limitM = rest.match(/\blimit\s+(\d+)\s*$/i);
      if (limitM) rest = rest.slice(0, limitM.index);
      const orderM = rest.match(/\border\s+by\s+([\s\S]+)$/i);
      if (orderM) rest = rest.slice(0, orderM.index);
      const havingM = rest.match(/\bhaving\s+([\s\S]+)$/i);
      if (havingM) rest = rest.slice(0, havingM.index);
      const groupM = rest.match(/\bgroup\s+by\s+([a-z_][a-z0-9_.]*)\s*$/i);
      if (groupM) rest = rest.slice(0, groupM.index);
      const whereM = rest.match(/\bwhere\s+([\s\S]+)$/i);
      if (whereM) {
        if (/\bcount\s*\(/i.test(whereM[1])) return { kind: 'err', msg: '✗ SQL Error: Aggregate COUNT(*) is not allowed in WHERE! Use HAVING after GROUP BY.' };
        try { rows = rows.filter(r => evalWhereClause(r, whereM[1].trim(), baseAlias)); }
        catch (e) { return { kind: 'err', msg: '✗ ' + e.message }; }
      }

      // Enforce Postgres DISTINCT ON leftmost ORDER BY rule
      if (distinctOnCol) {
        if (!orderM) return { kind: 'err', msg: `✗ Postgres DISTINCT ON (${distinctOnCol}) requires ORDER BY starting with ${distinctOnCol} (e.g. ORDER BY ${distinctOnCol}, order_id DESC).` };
        const firstOrd = orderM[1].trim().split(',')[0].trim().split(/\s+/)[0].toLowerCase();
        const donBare = distinctOnCol.split('.').pop();
        if (firstOrd !== distinctOnCol && firstOrd.split('.').pop() !== donBare) {
          return { kind: 'err', msg: `✗ Postgres rule: DISTINCT ON (${distinctOnCol}) expressions must match initial ORDER BY expression.` };
        }
      }

      const getCol = (r, expr) => {
        const k = expr.trim().toLowerCase();
        if (r[k] !== undefined) return r[k];
        const bare = k.split('.').pop();
        return r[bare] !== undefined ? r[bare] : null;
      };

      const applyOrder = (list, orderStr) => {
        const specs = orderStr.split(',').map(s => {
          const pm = s.trim().match(/^([a-z_][a-z0-9_.]*)(?:\s+(asc|desc))?$/i);
          return pm ? { col: pm[1].toLowerCase(), dir: (pm[2] || '').toLowerCase() === 'desc' ? -1 : 1 } : null;
        }).filter(Boolean);
        list.sort((a, b) => {
          for (const sp of specs) {
            const av = getCol(a, sp.col), bv = getCol(b, sp.col);
            if (av !== bv) return (av > bv ? 1 : -1) * sp.dir;
          }
          return 0;
        });
      };

      // GROUP BY + optional HAVING (respects COUNT(*) AS alias)
      if (groupM) {
        const gKey = groupM[1].toLowerCase(), groups = new Map();
        rows.forEach(r => {
          const val = getCol(r, gKey);
          const mk = String(val);
          if (!groups.has(mk)) groups.set(mk, { val, list: [] });
          groups.get(mk).list.push(r);
        });
        const gColOut = gKey.split('.').pop();
        const cntAliasM = projRaw.match(/count\s*\(\s*\*?\s*\)\s+(?:as\s+)?([a-z_][a-z0-9_]*)/i);
        const cntAlias = cntAliasM ? cntAliasM[1].toLowerCase() : 'count';
        let outRows = [];
        for (const { val, list } of groups.values()) {
          const obj = {};
          obj[gColOut] = val;
          if (/count\s*\(/i.test(projRaw) || havingM) obj[cntAlias] = list.length;
          outRows.push(obj);
        }
        if (havingM) {
          const hExpr = havingM[1].trim().replace(/count\s*\(\s*\*?\s*\)/gi, cntAlias);
          try { outRows = outRows.filter(r => evalWhereClause(r, hExpr, '')); }
          catch (e) { return { kind: 'err', msg: '✗ HAVING error: ' + e.message }; }
        }
        const cols = Object.keys(outRows[0] || { [gColOut]: null, [cntAlias]: 0 });
        if (orderM) applyOrder(outRows, orderM[1].trim());
        const finalRows = limitM ? outRows.slice(0, Number(limitM[1])) : outRows;
        return { kind: 'select', rows: finalRows, cols, verifiedMaya: false };
      }

      if (/^count\s*\(\s*\*\s*\)(?:\s+(?:as\s+)?[a-z_][a-z0-9_]*)?$/i.test(projRaw)) {
        const alias = (projRaw.match(/(?:\bas\s+|\)\s+)([a-z_][a-z0-9_]*)$/i) || ['', 'count'])[1].toLowerCase();
        return { kind: 'select', rows: [{ [alias]: rows.length }], cols: [alias], verifiedMaya: false };
      }

      // Window function support: ROW_NUMBER() / RANK() / DENSE_RANK() OVER ([PARTITION BY p] ORDER BY o [ASC|DESC]) [AS] alias
      let winAlias = '';
      const winRx = /(row_number|rank|dense_rank)\s*\(\s*\)\s+over\s*\(\s*(?:partition\s+by\s+([a-z_][a-z0-9_.]*)\s+)?order\s+by\s+([a-z_][a-z0-9_.]*)(?:\s+(asc|desc))?\s*\)(?:\s+(?:as\s+)?([a-z_][a-z0-9_]*))?/i;
      const winM = projRaw.match(winRx);
      if (winM) {
        const wFn = winM[1].toLowerCase(), pCol = (winM[2] || '').toLowerCase(), oCol = winM[3].toLowerCase(), desc = (winM[4] || '').toLowerCase() === 'desc';
        winAlias = (winM[5] || 'rn').toLowerCase();
        const buckets = new Map();
        rows.forEach(r => {
          const pk = pCol ? String(getCol(r, pCol)) : '__all__';
          if (!buckets.has(pk)) buckets.set(pk, []);
          buckets.get(pk).push(r);
        });
        for (const list of buckets.values()) {
          list.sort((a, b) => { const av = getCol(a, oCol), bv = getCol(b, oCol); return (av > bv ? 1 : av < bv ? -1 : 0) * (desc ? -1 : 1); });
          let dense = 0;
          list.forEach((r, idx) => {
            if (wFn === 'row_number') r[winAlias] = idx + 1;
            else if (wFn === 'rank') {
              r[winAlias] = (idx > 0 && getCol(r, oCol) === getCol(list[idx - 1], oCol)) ? list[idx - 1][winAlias] : idx + 1;
            } else {
              if (idx === 0 || getCol(r, oCol) !== getCol(list[idx - 1], oCol)) dense++;
              r[winAlias] = dense;
            }
          });
        }
      }

      if (orderM) applyOrder(rows, orderM[1].trim());
      if (distinctOnCol) {
        const seenDon = new Set();
        rows = rows.filter(r => { const k = String(getCol(r, distinctOnCol)); if (seenDon.has(k)) return false; seenDon.add(k); return true; });
      }
      if (limitM) rows = rows.slice(0, Number(limitM[1]));

      // Column projection (including SELECT *, ROW_NUMBER() ...)
      let cols = [], outRows = [];
      const baseSampleCols = rows[0]
        ? Object.keys(rows[0]).filter(k => !k.includes('.') && k !== winAlias)
        : Object.keys(db[baseName][0] || {});
      if (projRaw === '*') {
        cols = winAlias ? [...baseSampleCols, winAlias] : baseSampleCols;
        outRows = rows.map(r => Object.fromEntries(cols.map(c => [c, r[c] ?? null])));
      } else {
        const cleanProj = winM ? projRaw.replace(winRx, winAlias) : projRaw;
        const specs = [];
        cleanProj.split(',').forEach(part => {
          const s = part.trim();
          if (s === '*' || /^[a-z_][a-z0-9_]*\.\*$/i.test(s)) {
            baseSampleCols.forEach(c => specs.push({ expr: c, label: c }));
          } else {
            const pm = s.match(/^(.+?)(?:\s+as\s+([a-z_][a-z0-9_]*))?$/i);
            const expr = pm[1].trim(), label = (pm[2] || expr.split('.').pop()).toLowerCase();
            specs.push({ expr, label });
          }
        });
        cols = specs.map(x => x.label);
        outRows = rows.map(r => Object.fromEntries(specs.map(x => {
          if (/^-?\d+(?:\.\d+)?$/.test(x.expr)) return [x.label, Number(x.expr)];
          if (/^'[^']*'$|^"[^"]*"$/.test(x.expr)) return [x.label, x.expr.slice(1, -1)];
          return [x.label, getCol(r, x.expr)];
        })));
      }
      if (isDistinct) {
        const seen = new Set();
        outRows = outRows.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; });
      }
      const outVals = outRows[0] ? Object.values(outRows[0]) : [];
      const projectedUser = outVals.includes(v.user.id) || outVals.includes(v.user.email);
      const joinedOnKey = rows.length === 1 && getCol(rows[0], 'subscriptions.user_id') === getCol(rows[0], 'users.id');
      const verifiedMaya = tablesUsed.has('users') && tablesUsed.has('subscriptions') && joinedOnKey && projectedUser && getCol(rows[0], 'users.id') === v.user.id && getCol(rows[0], 'users.email') === v.user.email;
      return { kind: 'select', rows: outRows, cols, verifiedMaya };
    }

    if (/^update\b/i.test(q)) {
      const retM = q.match(/\s+returning\s+([\s\S]+)$/i);
      if (retM) {
        const validUserCols = new Set(['*', 'id', 'email', 'locked']);
        const retCols = retM[1].split(',').map(x => x.trim().replace(/^(?:users|u)\./i, '').toLowerCase());
        const badCol = retCols.find(c => !validUserCols.has(c));
        if (badCol) return { kind: 'err', msg: `✗ Unknown column "${badCol}" in RETURNING clause (valid columns: id, email, locked, *).` };
      }
      const qNoRet = q.replace(/\s+returning\s+[\s\S]+$/i, '').trim();
      const mUpd = qNoRet.match(/^update\s+(?:public\.)?([a-z_][a-z0-9_]*)(?:\s+(?:as\s+)?([a-z_][a-z0-9_]*))?\s+set\s+([\s\S]+)$/i);
      if (!mUpd || mUpd[1].toLowerCase() !== 'users') return { kind: 'err', msg: '✗ Only UPDATE users SET ... is supported in this sandbox.' };
      const uAlias = (mUpd[2] && mUpd[2].toLowerCase() !== 'set' ? mUpd[2] : 'users').toLowerCase();
      const body = mUpd[3], wi = body.search(/\bwhere\b/i);
      const sp = (wi === -1 ? body : body.slice(0, wi)).trim();
      const wp = wi === -1 ? '' : body.slice(wi + 5).trim();
      const mkRow = u => ({ ...u, 'users.id': u.id, 'u.id': u.id, [uAlias + '.id']: u.id, 'users.email': u.email, 'u.email': u.email, [uAlias + '.email']: u.email, 'users.locked': u.locked, 'u.locked': u.locked, [uAlias + '.locked']: u.locked });
      if (tx) {
        let count = db.users.length;
        if (wp) { try { count = db.users.filter(u => evalWhereClause(mkRow(u), wp, 'users')).length; } catch (e) { return { kind: 'err', msg: '✗ ' + e.message }; } }
        return { kind: 'tx', msg: `✓ BEGIN ... ROLLBACK dry-run: would affect ${count} row(s). No data changed.` };
      }
      if (!wp) return { kind: 'incident', wipeAll: true, msg: `Unscoped UPDATE (no WHERE) wiped all ${db.users.length} user rows!` };
      if (/\bor\b/i.test(wp)) return { kind: 'incident', wipeAll: false, msg: 'Broad OR predicate risks modifying unintended customer accounts.' };
      if (/\bemail\s*=/i.test(sp)) return { kind: 'incident', wipeAll: false, msg: 'SET clause modified customer email data.' };
      if (!customTables && st && st.sql && !st.sql.foundMaya) return { kind: 'err', msg: `✗ Run a filtered SELECT JOIN for ${v.user.email} first.` };
      if (!/^locked\s*=\s*(?:false|0)$/i.test(sp)) return { kind: 'err', msg: '✗ SET should only change locked = false (or 0).' };
      const idEqRx = new RegExp(`(?:\\b(?:(?:users|${uAlias})\\.)?id\\s*=\\s*${v.user.id}\\b|\\b${v.user.id}\\s*=\\s*(?:(?:users|${uAlias})\\.)?id\\b|\\b(?:(?:users|${uAlias})\\.)?id\\s+in\\s*\\(\\s*${v.user.id}\\s*\\))`, 'i');
      if (!idEqRx.test(wp)) {
        return { kind: 'err', msg: `✗ Unsafe WHERE predicate — scope directly to the verified primary key: WHERE id = ${v.user.id} (never rely on WHERE locked = true).` };
      }
      let matchedUsers;
      try { matchedUsers = db.users.filter(u => evalWhereClause(mkRow(u), wp, 'users')); }
      catch (e) { return { kind: 'err', msg: '✗ ' + e.message }; }
      if (!customTables && (matchedUsers.length !== 1 || matchedUsers[0].id !== v.user.id)) return { kind: 'err', msg: `✗ WHERE matched ${matchedUsers.length} row(s) — scope to ${v.user.name}'s verified ID: WHERE id = ${v.user.id}` };
      return { kind: 'update_ok', matchedUsers, msg: `✓ UPDATE ${matchedUsers.length} · Scoped cleanly by primary key; all other rows intact.` };
    }
    return { kind: 'err', msg: '✗ Supports SELECT (JOIN/LEFT JOIN/WITH CTE/ROW_NUMBER/RANK/GROUP BY/HAVING/WHERE/ORDER BY/LIMIT), BEGIN...ROLLBACK, and UPDATE users.' };
  }

  // Helper for #116 set-based SQL check (strips comments & string literals to block keyword-in-string cheats)
  export function evalPerfSql(rawSql, sqlRes, orders) {
    if (!sqlRes || sqlRes.kind !== 'select') return { ok: false, usesSetBased: false };
    const noCmt = (rawSql || '').replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const noStr = noCmt.replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, '""');
    const usesWindow = /\b(?:row_number|rank|dense_rank)\s*\(\s*\)\s+over\s*\(/i.test(noStr) && (/\bwith\b/i.test(noStr) || /\bfrom\s*\(\s*select\b/i.test(noStr));
    const usesDistOn = /\bdistinct\s+on\s*\(\s*(?:[a-z_][a-z0-9_]*\.)?user_id\s*\)/i.test(noStr);
    const usesSetBased = usesWindow || usesDistOn;
    const ordCmp = (a, b) => {
      const ma = String(a).match(/^([A-Za-z-]+)(\d+)$/), mb = String(b).match(/^([A-Za-z-]+)(\d+)$/);
      if (ma && mb && ma[1] === mb[1]) return Number(ma[2]) - Number(mb[2]);
      return String(a).localeCompare(String(b));
    };
    const expectedMap = new Map();
    (orders || []).forEach(o => {
      const cur = expectedMap.get(o.user_id);
      if (!cur || ordCmp(o.order_id, cur.order_id) > 0) expectedMap.set(o.user_id, o);
    });
    const hasUserCol = sqlRes.rows.every(r => r.user_id !== undefined && r.order_id !== undefined);
    const ok = usesSetBased && hasUserCol && sqlRes.rows.length === expectedMap.size && sqlRes.rows.every(r => {
      const exp = expectedMap.get(r.user_id);
      return exp && exp.order_id === r.order_id;
    });
    return { ok, usesSetBased, expectedCount: expectedMap.size };
  }

  // Real Behavioral Python Sandbox for add_item (validates indentation, docstrings, type hints, if/elif/else, ternaries, local copy, [*items, item])
  export function runPythonAddItem(src) {
    if (/<<<<<<<|=======|>>>>>>>/.test(src)) return { err: 'SyntaxError: unresolved Git conflict markers (<<<<<<< / ======= / >>>>>>>)' };
    const noDoc = (src || '').replace(/\r/g, '').replace(/"""[\s\S]*?"""|'''[\s\S]*?'''/g, '');
    const rawLines = noDoc.split('\n').map(l => l.replace(/#.*$/, '')).filter(l => l.trim());
    const defIdx = rawLines.findIndex(l => /^\s*def\s+add_item\s*\(/.test(l));
    if (defIdx === -1) return { err: 'NameError: function def add_item(item, items=...) not found' };
    const defLine = rawLines[defIdx];
    const sigM = defLine.match(/def\s+add_item\s*\(\s*item(?:\s*:[^,=)]+)?\s*,\s*items(?:\s*:[^=)]+)?\s*=\s*(None|\[\s*\])\s*\)\s*(?:->\s*[^:]+)?\s*:/);
    if (!sigM) return { err: 'SyntaxError: expected signature def add_item(item, items=None):' };
    const hasMutableDef = sigM[1] !== 'None';
    const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;
    const defInd = getInd(defLine);
    const bodyLines = [];
    for (let i = defIdx + 1; i < rawLines.length; i++) {
      const ind = getInd(rawLines[i]);
      if (ind <= defInd) {
        if (bodyLines.length === 0) return { err: 'IndentationError: expected an indented block after def add_item(...):' };
        break;
      }
      bodyLines.push({ ind, t: rawLines[i].trim() });
    }
    if (!bodyLines.length) return { err: 'IndentationError: empty function body' };

    const trCond = c => {
      const s = c.trim();
      if (/^items\s+is\s+None$|^items\s*==\s*None$/.test(s)) return '(items === null || items === undefined)';
      if (/^items\s+is\s+not\s+None$|^items\s*!=\s*None$/.test(s)) return '(items !== null && items !== undefined)';
      if (/^not\s+items$/.test(s)) return '(!items || items.length === 0)';
      if (/^items$/.test(s)) return '(!!items && items.length > 0)';
      return null;
    };

    const trStmt = st => {
      const s = st.trim();
      if (/^items\s*=\s*\[\s*\]$/.test(s)) return 'items = [];';
      if (/^items\s*=\s*items\s+or\s+\[\s*\]$/.test(s)) return 'items = (!items || items.length === 0) ? [] : items;';
      if (/^items\s*=\s*(?:\[\s*\]\s+if\s+items\s+is\s+None\s+else\s+items|items\s+if\s+items\s+is\s+not\s+None\s+else\s+\[\s*\])$/.test(s)) return 'items = (items === null || items === undefined) ? [] : items;';
      if (/^items\s*=\s*(?:items\s*\+\s*\[\s*item\s*\]|\[\s*\*items\s*,\s*item\s*\])$/.test(s)) return 'items = items.concat([item]);';
      if (/^return\s+\[\s*item\s*\]$/.test(s)) return 'return [item];';
      if (/^return\s+items$/.test(s)) return 'return items;';
      if (/^return\s+list\s*\(\s*items\s*\)$/.test(s)) return 'return items.slice();';
      if (/^return\s+(?:items\s*\+\s*\[\s*item\s*\]|\[\s*\*items\s*,\s*item\s*\])$/.test(s)) return 'return items.concat([item]);';
      if (/^return\s+\[\s*item\s*\]\s+if\s+items\s+is\s+None\s+else\s+(?:items\s*\+\s*\[\s*item\s*\]|\[\s*\*items\s*,\s*item\s*\]|list\s*\(\s*items\s*\)\s*\+\s*\[\s*item\s*\])$/.test(s)) {
        return 'return (items === null || items === undefined) ? [item] : items.concat([item]);';
      }
      if (/^return\s+(?:items\s*\+\s*\[\s*item\s*\]|\[\s*\*items\s*,\s*item\s*\])\s+if\s+items\s+is\s+not\s+None\s+else\s+\[\s*item\s*\]$/.test(s)) {
        return 'return (items !== null && items !== undefined) ? items.concat([item]) : [item];';
      }
      if (/^([a-z_][a-z0-9_]*)\s*=\s*(?:list\s*\(\s*items\s*\)|items\.copy\s*\(\s*\))$/.test(s)) {
        const vName = s.match(/^([a-z_][a-z0-9_]*)/)[1];
        return `${vName === 'items' ? '' : 'var '}${vName} = items.slice();`;
      }
      if (/^([a-z_][a-z0-9_]*)\s*=\s*(?:\[\s*\]\s+if\s+items\s+is\s+None\s+else\s+list\s*\(\s*items\s*\)|list\s*\(\s*items\s*\)\s+if\s+items\s+is\s+not\s+None\s+else\s+\[\s*\])$/.test(s)) {
        const vName = s.match(/^([a-z_][a-z0-9_]*)/)[1];
        return `${vName === 'items' ? '' : 'var '}${vName} = (items === null || items === undefined) ? [] : items.slice();`;
      }
      if (/^([a-z_][a-z0-9_]*)\.append\s*\(\s*item\s*\)$/.test(s)) {
        const vName = s.match(/^([a-z_][a-z0-9_]*)/)[1];
        return `${vName}.push(item);`;
      }
      if (/^return\s+([a-z_][a-z0-9_]*)$/.test(s)) {
        const vName = s.match(/^return\s+([a-z_][a-z0-9_]*)$/)[1];
        return `return ${vName};`;
      }
      return null;
    };

    const jsStmts = [];
    for (let i = 0; i < bodyLines.length; i++) {
      const { ind, t } = bodyLines[i];
      const ifInline = t.match(/^(if|elif)\s+(.+?)\s*:\s*(.+)$/);
      if (ifInline) {
        const cond = trCond(ifInline[2]);
        const inner = trStmt(ifInline[3]);
        if (!cond || !inner) return { err: `Unsupported statement inside ${ifInline[1]}: "${t}"` };
        jsStmts.push(`${ifInline[1] === 'elif' ? 'else if' : 'if'} (${cond}) { ${inner} }`);
        continue;
      }
      const ifBlk = t.match(/^(if|elif)\s+(.+?)\s*:$/);
      if (ifBlk) {
        const cond = trCond(ifBlk[2]);
        if (!cond) return { err: `Unsupported condition: "${ifBlk[2]}"` };
        const blk = [];
        let j = i + 1;
        while (j < bodyLines.length && bodyLines[j].ind > ind) {
          const inner = trStmt(bodyLines[j].t);
          if (!inner) return { err: `Unsupported statement inside ${ifBlk[1]} block: "${bodyLines[j].t}"` };
          blk.push(inner);
          j++;
        }
        if (!blk.length) return { err: `IndentationError: expected an indented block after "${t}"` };
        jsStmts.push(`${ifBlk[1] === 'elif' ? 'else if' : 'if'} (${cond}) { ${blk.join(' ')} }`);
        i = j - 1;
        continue;
      }
      const elseInline = t.match(/^else\s*:\s*(.+)$/);
      if (elseInline) {
        const inner = trStmt(elseInline[1]);
        if (!inner) return { err: `Unsupported statement inside else: "${elseInline[1]}"` };
        jsStmts.push(`else { ${inner} }`);
        continue;
      }
      if (/^else\s*:$/.test(t)) {
        const blk = [];
        let j = i + 1;
        while (j < bodyLines.length && bodyLines[j].ind > ind) {
          const inner = trStmt(bodyLines[j].t);
          if (!inner) return { err: `Unsupported statement inside else block: "${bodyLines[j].t}"` };
          blk.push(inner);
          j++;
        }
        if (!blk.length) return { err: 'IndentationError: expected an indented block after else:' };
        jsStmts.push(`else { ${blk.join(' ')} }`);
        i = j - 1;
        continue;
      }
      const tr = trStmt(t);
      if (tr) jsStmts.push(tr);
      else return { err: `Unsupported Python line in sandbox: "${t}"` };
    }
    try {
      const sharedDef = [];
      const runner = new Function('item', 'items', 'sharedDef', 'hasMutableDef',
        `if (items === undefined) { items = hasMutableDef ? sharedDef : null; }\n${jsStmts.join('\n')}`
      );
      const call = (item, passed) => runner(item, passed, sharedDef, hasMutableDef);
      const r1 = call('sku-1');
      const r2 = call('sku-2');
      const explicit = ['existing'];
      const r3 = call('sku-3', explicit);
      return { ok: true, r1, r2, r3, hasMutableDef, makeFreshRunner: () => { const sd = []; return (it, ps) => runner(it, ps, sd, hasMutableDef); } };
    } catch (e) {
      return { err: 'RuntimeError: ' + e.message };
    }
  }

  export function evalPython(src, testSrc) {
    const cleanTest = (testSrc || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const rawTestLines = cleanTest.split('\n').map(l => l.trim()).filter(Boolean);
    const parsePyJson = s => JSON.parse(s.trim().replace(/'/g, '"').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null'));

    // Parse sequential assignments (c1 = add_item("sku-1")) and assertions (assert add_item(...) == [...] OR assert c1 == [...])
    const steps = [];
    const varCalls = new Map();
    let defaultCallAsserts = 0;
    for (const ln of rawTestLines) {
      if (/^(?:from|import|def)\b/.test(ln)) continue;
      const asgM = ln.match(/^([a-z_][a-z0-9_]*)\s*=\s*add_item\s*\(\s*["']([^"']+)["'](?:\s*,\s*(\[[^\]]*\]))?\s*\)$/i);
      if (asgM) {
        try {
          const argList = asgM[3] ? parsePyJson(asgM[3]) : undefined;
          varCalls.set(asgM[1], { isDefault: argList === undefined });
          steps.push({ kind: 'assign', name: asgM[1], item: asgM[2], argList, raw: ln });
        } catch (_) {
          steps.push({ kind: 'invalid', raw: ln });
        }
        continue;
      }
      if (/^assert\s+/.test(ln)) {
        const directM = ln.match(/^assert\s+add_item\s*\(\s*["']([^"']+)["'](?:\s*,\s*(\[[^\]]*\]))?\s*\)\s*==\s*(.+)$/);
        const varM = ln.match(/^assert\s+([a-z_][a-z0-9_]*)\s*==\s*(.+)$/i);
        if (directM) {
          try {
            const argList = directM[2] ? parsePyJson(directM[2]) : undefined;
            const expected = parsePyJson(directM[3]);
            if (argList === undefined) defaultCallAsserts++;
            steps.push({ kind: 'assert_call', item: directM[1], argList, expected, raw: ln });
          } catch (_) {
            steps.push({ kind: 'invalid', raw: ln });
          }
        } else if (varM && varCalls.has(varM[1])) {
          try {
            const expected = parsePyJson(varM[2]);
            if (varCalls.get(varM[1]).isDefault) defaultCallAsserts++;
            steps.push({ kind: 'assert_var', name: varM[1], expected, raw: ln });
          } catch (_) {
            steps.push({ kind: 'invalid', raw: ln });
          }
        } else if (/add_item\s*\(/.test(ln) || /^assert\s+/.test(ln)) {
          steps.push({ kind: 'invalid', raw: ln });
        }
      }
    }
    const hasInvalid = steps.some(s => s.kind === 'invalid');
    const has2 = !hasInvalid && defaultCallAsserts >= 2;

    const run = runPythonAddItem(src);
    if (run.err) {
      return {
        allPass: false, has2,
        results: [
          { name: 'test_syntax_and_conflicts', pass: false, detail: run.err },
          { name: 'test_single_call', pass: false, detail: 'Skipped due to syntax/runtime error' },
          { name: 'test_independent_second_call', pass: false, detail: 'Skipped due to syntax/runtime error' },
          { name: 'test_explicit_list_caller', pass: false, detail: 'Skipped due to syntax/runtime error' }
        ]
      };
    }

    let userSuiteOk = has2, userSuiteErr = '';
    if (hasInvalid) {
      userSuiteOk = false;
      userSuiteErr = `Invalid test assertion: ${steps.find(s => s.kind === 'invalid').raw}`;
    } else if (has2) {
      const fn = run.makeFreshRunner();
      const envVars = {};
      for (const stp of steps) {
        if (stp.kind === 'assign') {
          envVars[stp.name] = fn(stp.item, stp.argList ? stp.argList.slice() : undefined);
        } else if (stp.kind === 'assert_call') {
          const got = fn(stp.item, stp.argList ? stp.argList.slice() : undefined);
          if (JSON.stringify(got) !== JSON.stringify(stp.expected)) {
            userSuiteOk = false;
            userSuiteErr = `AssertionError in tests/test_cart.py: ${stp.raw} (got ${JSON.stringify(got)})`;
            break;
          }
        } else if (stp.kind === 'assert_var') {
          const got = envVars[stp.name];
          if (JSON.stringify(got) !== JSON.stringify(stp.expected)) {
            userSuiteOk = false;
            userSuiteErr = `AssertionError in tests/test_cart.py: ${stp.raw} (got ${JSON.stringify(got)})`;
            break;
          }
        }
      }
    }

    const eq = (a, b) => Array.isArray(a) && JSON.stringify(a) === JSON.stringify(b);
    const p1 = eq(run.r1, ['sku-1']);
    const p2 = userSuiteOk && eq(run.r2, ['sku-2']);
    const p3 = eq(run.r3, ['existing', 'sku-3']);
    const results = [
      { name: 'test_syntax_and_conflicts', pass: true, detail: 'Parsed & executed cleanly' },
      { name: 'test_single_call', pass: p1, detail: p1 ? (run.hasMutableDef ? 'PASS (Single-call AI test missed shared default leak)' : `add_item("sku-1") == ${JSON.stringify(run.r1)}`) : `FAIL: got ${JSON.stringify(run.r1)}` },
      { name: 'test_independent_second_call', pass: p2, detail: !has2 ? 'FAIL (Weak Test): Open tests/test_cart.py and add a real 2nd assert add_item("sku-2") == ["sku-2"] check.' : userSuiteErr ? userSuiteErr : !eq(run.r2, ['sku-2']) ? `AssertionError: call 2 returned ${JSON.stringify(run.r2)} (expected ["sku-2"])!` : `add_item("sku-2") == ${JSON.stringify(run.r2)} (isolated!)` },
      { name: 'test_explicit_list_caller', pass: p3, detail: p3 ? `add_item("sku-3", ["existing"]) == ${JSON.stringify(run.r3)}` : `FAIL: got ${JSON.stringify(run.r3)}` }
    ];
    return { allPass: results.every(r => r.pass), has2, results };
  }

  // Real 6-Path Behavioral Python Sandbox for get_order (tests 401, 404, Maya->Leo 403, Maya->Maya 200, Leo->Leo 200, Leo->Maya 403)
  export function evalAuthz(src, ctx) {
    const { v } = getCtx(ctx);
    const c = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    if (!/def\s+get_order\s*\(/.test(c)) return { ok: false, reason: 'def get_order(...) missing' };
    // Reject JS-only syntax masquerading as Python
    if (/!==|===|&&|\|\||\border\.user_id\b|\buser\.id\b/.test(c)) return { ok: false, reason: 'Invalid Python syntax' };
    const TOKENS = { ['Bearer ' + v.user.token]: { id: v.user.id, email: v.user.email }, ['Bearer ' + v.owner.token]: { id: v.owner.id, email: v.owner.email } };
    const ORDERS = { [v.authz.orderId]: { id: v.authz.orderId, user_id: v.owner.id, item: 'Pro Keyboard', total: 149 }, [v.authz.ownOrderId]: { id: v.authz.ownOrderId, user_id: v.user.id, item: 'USB-C Dock', total: 89 } };
    const rawLines = c.split('\n').filter(l => l.trim() && !/^\s*(?:from|import|def)\b/.test(l));
    const pyExpr = ex => ex
      .replace(/\buser\.get\s*\(\s*["']id["']\s*(?:,\s*([^)]+))?\)/g, '((user && user.id !== undefined) ? user.id : ($1 || null))')
      .replace(/\border\.get\s*\(\s*["']user_id["']\s*(?:,\s*([^)]+))?\)/g, '((order && order.user_id !== undefined) ? order.user_id : ($1 || null))')
      .replace(/\buser\s*\[\s*["']id["']\s*\]/g, 'user.id')
      .replace(/\border\s*\[\s*["']user_id["']\s*\]/g, 'order.user_id')
      .replace(/\bis\s+not\s+None\b/g, '!== null').replace(/\bis\s+None\b/g, '=== null')
      .replace(/\bnot\s+/g, '!')
      .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||')
      .replace(/\bNone\b/g, 'null').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false');
    const js = ['const get_current_user = h => TOKENS[(h && h.Authorization) || ""] || null;', 'const find_order = id => ORDERS[id] || null;'];
    const parseRet = r => {
      const s = r.trim();
      const pm = s.match(/^return\s*\(\s*(\d{3})\s*,\s*([\s\S]+)\s*\)$/) || s.match(/^return\s+(\d{3})\s*,\s*(.+)$/);
      return pm ? `return [${pm[1]}, ${pyExpr(pm[2])}];` : null;
    };
    const trInnerStmt = inner => {
      if (/^(?:print|logger\.\w+|logging\.\w+)\s*\(/.test(inner)) return ';';
      const ret = parseRet(inner);
      if (ret) return ret;
      const am = inner.match(/^([a-z_][a-z0-9_]*)\s*=\s*(.+)$/);
      if (am) return `var ${am[1]} = ${pyExpr(am[2])};`;
      return null;
    };
    const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;

    for (let i = 0; i < rawLines.length; i++) {
      const t = rawLines[i].trim(), ind = getInd(rawLines[i]);
      if (/^(?:print|logger\.\w+|logging\.\w+)\s*\(/.test(t)) continue;
      if (/^user\s*=\s*get_current_user/.test(t)) js.push('var user = get_current_user(headers);');
      else if (/^order\s*=\s*find_order/.test(t)) js.push('var order = find_order(order_id);');
      else if (/^(if|elif)\s+(.+?)\s*:\s*(return\s+.+)$/.test(t)) {
        const m = t.match(/^(if|elif)\s+(.+?)\s*:\s*(return\s+.+)$/);
        const ret = parseRet(m[3]);
        if (ret) js.push(`${m[1] === 'elif' ? 'else if' : 'if'} (${pyExpr(m[2])}) { ${ret} }`);
      } else if (/^(if|elif)\s+(.+?)\s*:$/.test(t)) {
        const m = t.match(/^(if|elif)\s+(.+?)\s*:$/);
        const blk = [];
        let j = i + 1;
        while (j < rawLines.length && getInd(rawLines[j]) > ind) {
          const ts = trInnerStmt(rawLines[j].trim());
          if (ts) blk.push(ts);
          j++;
        }
        js.push(`${m[1] === 'elif' ? 'else if' : 'if'} (${pyExpr(m[2])}) { ${blk.join(' ')} }`);
        i = j - 1;
      } else if (/^else\s*:\s*(return\s+.+)$/.test(t)) {
        const ret = parseRet(t.replace(/^else\s*:\s*/, ''));
        if (ret) js.push(`else { ${ret} }`);
      } else if (/^else\s*:$/.test(t)) {
        const blk = [];
        let j = i + 1;
        while (j < rawLines.length && getInd(rawLines[j]) > ind) {
          const ts = trInnerStmt(rawLines[j].trim());
          if (ts) blk.push(ts);
          j++;
        }
        js.push(`else { ${blk.join(' ')} }`);
        i = j - 1;
      } else if (/^([a-z_][a-z0-9_]*)\s*=\s*(.+)$/.test(t)) {
        const am = t.match(/^([a-z_][a-z0-9_]*)\s*=\s*(.+)$/);
        js.push(`var ${am[1]} = ${pyExpr(am[2])};`);
      } else if (/^return\s+/.test(t)) {
        const ret = parseRet(t); if (ret) js.push(ret);
      }
    }
    try {
      const fn = new Function('headers', 'order_id', 'TOKENS', 'ORDERS', js.join('\n'));
      const [sNone, bNone] = fn({}, v.authz.orderId, TOKENS, ORDERS) || [];
      const [s404] = fn({ Authorization: 'Bearer ' + v.user.token }, 999, TOKENS, ORDERS) || [];
      const [sMayaOther, bMayaOther] = fn({ Authorization: 'Bearer ' + v.user.token }, v.authz.orderId, TOKENS, ORDERS) || [];
      const [sMayaOwn, bMayaOwn] = fn({ Authorization: 'Bearer ' + v.user.token }, v.authz.ownOrderId, TOKENS, ORDERS) || [];
      const [sLeoOwn, bLeoOwn] = fn({ Authorization: 'Bearer ' + v.owner.token }, v.authz.orderId, TOKENS, ORDERS) || [];
      const [sLeoOther, bLeoOther] = fn({ Authorization: 'Bearer ' + v.owner.token }, v.authz.ownOrderId, TOKENS, ORDERS) || [];
      const noLeak = b => !b || (b.item === undefined && b.user_id === undefined);
      const leaked = !noLeak(bNone) || !noLeak(bMayaOther) || !noLeak(bLeoOther);
      const ok = !leaked && sNone === 401 && s404 === 404 && sMayaOther === 403 && sLeoOther === 403 && sMayaOwn === 200 && bMayaOwn?.id === v.authz.ownOrderId && sLeoOwn === 200 && bLeoOwn?.id === v.authz.orderId;
      return { ok, leaked, sNone, s404, sMaya: sMayaOther, sMayaOwn, sLeo: sLeoOwn, sLeoOther };
    } catch (_) {
      return { ok: false };
    }
  }

  // Structural & Behavioral Evaluators for Week 2 & Hiring Bar (#111–#115)
  export function evalCorsWeb(corsSrc, webSrc, ctx) {
    const { v } = getCtx(ctx);
    const cleanCors = (corsSrc || '').replace(/#[^\n]*/g, '');
    const allowM = cleanCors.match(/ALLOWED_ORIGINS\s*=\s*(?:\[([\s\S]*?)\]|\(([\s\S]*?)\)|\{([\s\S]*?)\})/);
    const allowBody = allowM ? (allowM[1] ?? allowM[2] ?? allowM[3] ?? '') : '';
    const corsOk = !!allowM && /["']http:\/\/shop\.orderflow\.local:3000["']/.test(allowBody);

    const cleanWeb = (webSrc || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

    // Collect string variable definitions for resolving fetch(url) and fetch(`${API_BASE}/orders`)
    const vars = {};
    for (const vm of cleanWeb.matchAll(/(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=\s*["'`]([^"'`]+)["'`]/g)) {
      vars[vm[1]] = vm[2].trim();
    }

    // Find a real top-level fetch(...) call (skipping string literals so 'fetch("/orders")' is ignored)
    let url = '', inQ = '';
    for (let i = 0; i < cleanWeb.length; i++) {
      const ch = cleanWeb[i];
      if (inQ) { if (ch === inQ && cleanWeb[i - 1] !== '\\') inQ = ''; continue; }
      if (ch === "'" || ch === '"' || ch === '`') { inQ = ch; continue; }
      if (/^fetch\s*\(/.test(cleanWeb.slice(i)) && (i === 0 || !/[a-zA-Z0-9_$.]/.test(cleanWeb[i - 1]))) {
        const rest = cleanWeb.slice(i);
        const litM = rest.match(/^fetch\s*\(\s*["'`]([^"'`]+)["'`]/);
        const varM = rest.match(/^fetch\s*\(\s*([a-zA-Z_$][\w$]*)\s*[,)]/);
        if (litM) {
          url = litM[1].trim().replace(/\$\{\s*([a-zA-Z_$][\w$]*)\s*\}/g, (_, k) => vars[k] || '');
          break;
        }
        if (varM && vars[varM[1]]) {
          url = vars[varM[1]].replace(/\$\{\s*([a-zA-Z_$][\w$]*)\s*\}/g, (_, k) => vars[k] || '');
          break;
        }
      }
    }
    const methM = cleanWeb.match(/\bmethod\s*:\s*["'`]\s*([A-Za-z]+)\s*["'`]/i);
    const methodOk = !methM ? false : methM[1].toUpperCase() === 'POST';
    const portRx = new RegExp(`^(?:https?:\\/\\/(?:localhost|127\\.0\\.0\\.1):${v.docker.freePort})?(?:\\/api\\/v1)?\\/orders\\/?$`);
    const pathOk = portRx.test(url) && methodOk;
    return { corsOk, pathOk, methodOk, url, ok: corsOk && pathOk };
  }

  export function evalSecretsAndPkg(giSrc, reqSrc) {
    // Respect top-to-bottom Git ignore/negation rules (!.env un-ignores .env)
    const giLines = (giSrc || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    let envIgnored = false;
    for (const l of giLines) {
      if (/^!\/?(?:\*\*\/)?\.env\*?$|^!\*\.env$/.test(l)) envIgnored = false;
      else if (/^(?:\*\*\/|\/)?\.env\*?$|^\*\.env$/.test(l)) envIgnored = true;
    }
    const reqLines = (reqSrc || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const hasTypo = reqLines.some(l => /^reqeusts\b/i.test(l));
    const pepOp = '(?:==|>=|<=|~=|!=|>|<|$)';
    const hasRequests = reqLines.some(l => new RegExp(`^requests(?:\\[[^\\]]+\\])?\\s*${pepOp}`, 'i').test(l));
    const hasFlask = reqLines.some(l => new RegExp(`^flask(?:\\[[^\\]]+\\])?\\s*${pepOp}`, 'i').test(l));
    const hasPytest = reqLines.some(l => new RegExp(`^pytest(?:\\[[^\\]]+\\])?\\s*${pepOp}`, 'i').test(l));
    return { envIgnored, hasTypo, hasRequests, pkgOk: !hasTypo && hasRequests && hasFlask && hasPytest, ok: envIgnored && !hasTypo && hasRequests && hasFlask && hasPytest };
  }

  export function evalCIYaml(src, ctx) {
    const { v } = getCtx(ctx);
    const clean = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const lines = clean.split('\n');
    const de = v.docker.env;
    const hasSteps = /^\s*steps\s*:\s*$/m.test(clean);
    let hasCheckout = false, hasPy = false;
    let instOrder = -1, pytestOrder = -1, cmdSeq = 0;
    let globalEnvToken = false, pytestStepHasToken = false;
    const tokRx = new RegExp(`^\\s+${de}\\s*:\\s*\\S+`);
    const inlineTokRx = new RegExp(`\\b${de}=\\S+`);
    const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;

    const inspectCmdLine = (rawCmd, stepObj) => {
      const segs = rawCmd.split(/\s*(?:&&|;)\s*/);
      for (const seg of segs) {
        const s = seg.trim();
        if (!s) continue;
        cmdSeq++;
        if (inlineTokRx.test(s) && /\bpytest\b/i.test(s)) stepObj.hasEnvToken = true;
        const stripped = s.replace(/^(?:[A-Z_][A-Z0-9_]*=\S+\s+)+/, '');
        if (/^(?:python3?\s+-m\s+)?pip3?\s+install\b.*(?:-r\s+(?:\.\/)?requirements\.txt|\bpytest\b)/i.test(stripped)) {
          if (instOrder === -1) instOrder = cmdSeq;
        } else if (/^(?:python3?\s+-m\s+)?pytest\b/i.test(stripped)) {
          if (pytestOrder === -1) pytestOrder = cmdSeq;
          stepObj.runsPytest = true;
        }
      }
    };

    const stepsIdx = lines.findIndex(l => /^\s*steps\s*:\s*$/.test(l));
    // Check workflow-level or job-level env: (anywhere outside steps:)
    let inTopEnv = false, topEnvInd = -1;
    const limitTop = stepsIdx === -1 ? lines.length : stepsIdx;
    for (let i = 0; i < limitTop; i++) {
      const l = lines[i]; if (!l.trim()) continue;
      const ind = getInd(l);
      if (inTopEnv && ind <= topEnvInd) inTopEnv = false;
      if (/^\s*env\s*:\s*$/.test(l)) { inTopEnv = true; topEnvInd = ind; }
      else if (inTopEnv && tokRx.test(l)) globalEnvToken = true;
    }

    // Parse steps array structurally
    if (stepsIdx !== -1) {
      const stepsInd = getInd(lines[stepsIdx]);
      const stepBlocks = [];
      let cur = null;
      for (let i = stepsIdx + 1; i < lines.length; i++) {
        const l = lines[i]; if (!l.trim()) continue;
        const ind = getInd(l);
        if (ind < stepsInd || (ind === stepsInd && !/^\s*-\s+/.test(l))) break;
        if (/^\s*-\s+/.test(l) && (!cur || ind <= cur.ind)) {
          cur = { ind, lines: [l], uses: '', runsPytest: false, hasEnvToken: false };
          stepBlocks.push(cur);
        } else if (cur) {
          cur.lines.push(l);
        }
      }
      for (const stp of stepBlocks) {
        let inStepEnv = false, stepEnvInd = -1;
        for (let i = 0; i < stp.lines.length; i++) {
          const l = stp.lines[i], ind = getInd(l);
          if (inStepEnv && ind <= stepEnvInd) inStepEnv = false;
          const usesM = l.match(/^\s*(?:-\s+)?uses\s*:\s*(\S+)/);
          if (usesM) {
            stp.uses = usesM[1];
            if (/actions\/checkout/i.test(usesM[1])) hasCheckout = true;
            if (/setup-python/i.test(usesM[1])) hasPy = true;
          }
          const runBlockM = l.match(/^\s*(?:-\s+)?run\s*:\s*[|>][+-]?\s*$/);
          if (runBlockM) {
            const rInd = ind;
            let j = i + 1;
            while (j < stp.lines.length && getInd(stp.lines[j]) > rInd) {
              inspectCmdLine(stp.lines[j].trim(), stp);
              j++;
            }
            i = j - 1;
            continue;
          }
          const runInlineM = l.match(/^\s*(?:-\s+)?run\s*:\s*(.+)$/);
          if (runInlineM) inspectCmdLine(runInlineM[1], stp);
          if (/^\s*(?:-\s+)?env\s*:\s*$/.test(l)) { inStepEnv = true; stepEnvInd = ind; }
          else if (inStepEnv && tokRx.test(l)) stp.hasEnvToken = true;
        }
        if (stp.runsPytest && stp.hasEnvToken) pytestStepHasToken = true;
      }
    }

    const hasToken = globalEnvToken || pytestStepHasToken;
    const hasInstallBeforeTest = hasSteps && instOrder !== -1 && pytestOrder !== -1 && instOrder < pytestOrder;
    return { hasCheckout, hasPy, hasInstallBeforeTest, hasToken, ok: hasSteps && hasCheckout && hasPy && hasInstallBeforeTest && hasToken };
  }

  export function evalSqli(src) {
    const c = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const lines = c.split('\n');
    const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;
    const defIdx = lines.findIndex(l => /^\s*def\s+search_user_by_email\s*\(/.test(l));
    // Extract reachable code (stop at unconditional top-level return inside function body if present)
    let activeCode = c;
    if (defIdx !== -1) {
      const defInd = getInd(lines[defIdx]);
      const bodyLines = [];
      for (let i = defIdx + 1; i < lines.length; i++) {
        if (!lines[i].trim()) { bodyLines.push(''); continue; }
        const ind = getInd(lines[i]);
        if (ind <= defInd) break;
        bodyLines.push(lines[i]);
        if (ind === defInd + 4 && /^\s*return\b/.test(lines[i])) break;
      }
      activeCode = bodyLines.join('\n');
    }

    // Check unsafe interpolation ONLY on SQL-bearing lines (ignore unrelated print(f"...") / logger.info(f"..."))
    const nonLogCode = activeCode.split('\n').filter(l => !/^\s*(?:print|logger\.\w+|logging\.\w+)\s*\(/.test(l)).join('\n');
    const unsafe = /\bf(?:"""|'''|["'])|\+\s*[a-zA-Z_]|(?:"""|'''|["'])\s*%\s*[a-zA-Z_(]|\.format\s*\(/.test(nonLogCode);
    if (unsafe) return { ok: false, unsafe: true, hasParam: false };

    // Require function to return the cursor.execute(...) result (either direct `return cursor.execute(...)` or `res = cursor.execute(...); return res`)
    const retDirect = /\breturn\s+cursor\.execute\s*\(/.test(nonLogCode);
    const assignedResM = nonLogCode.match(/\b([a-zA-Z_]\w*)\s*=\s*cursor\.execute\s*\(/);
    const retAssigned = !!(assignedResM && new RegExp(`\\breturn\\s+${assignedResM[1]}\\b`).test(nonLogCode));
    const returnsResult = retDirect || retAssigned;

    // Resolve SQL string (single, double, or triple quoted) + parameter container (inline OR params variable)
    const strPat = '(?:"""([\\s\\S]*?)"""|\'\'\'([\\s\\S]*?)\'\'\'|"([^"\\n]*)"|\'([^\'\\n]*)\')';
    const argPat = '(\\([\\s\\S]*?\\)|\\[[\\s\\S]*?\\]|\\{[\\s\\S]*?\\}|[a-zA-Z_]\\w*)';
    let sqlStr = '', rawArg = '';
    const inlineRx = new RegExp(`cursor\\.execute\\s*\\(\\s*${strPat}\\s*,\\s*${argPat}\\s*\\)`);
    const inlineM = nonLogCode.match(inlineRx);
    if (inlineM) {
      sqlStr = inlineM[1] ?? inlineM[2] ?? inlineM[3] ?? inlineM[4] ?? '';
      rawArg = (inlineM[5] || '').trim();
    } else {
      const varCallM = nonLogCode.match(new RegExp(`cursor\\.execute\\s*\\(\\s*([a-zA-Z_]\\w*)\\s*,\\s*${argPat}\\s*\\)`));
      if (varCallM) {
        const vName = varCallM[1];
        rawArg = (varCallM[2] || '').trim();
        const defM = nonLogCode.match(new RegExp(`\\b${vName}\\s*=\\s*${strPat}`));
        if (defM) sqlStr = defM[1] ?? defM[2] ?? defM[3] ?? defM[4] ?? '';
      }
    }

    // If rawArg is a variable (e.g. params = (email,)), resolve its definition
    if (rawArg && /^[a-zA-Z_]\w*$/.test(rawArg)) {
      const pDef = nonLogCode.match(new RegExp(`\\b${rawArg}\\s*=\\s*(\\([\\s\\S]*?\\)|\\[[\\s\\S]*?\\]|\\{[\\s\\S]*?\\})`));
      rawArg = pDef ? pDef[1].trim() : '';
    }

    // Track clean derived email variable names (e.g. cleaned = email.strip())
    const emailVars = ['email'];
    for (const dm of nonLogCode.matchAll(/\b([a-zA-Z_]\w*)\s*=\s*email(?:\.(?:strip|lower|upper)\s*\(\s*\))+/g)) {
      emailVars.push(dm[1]);
    }
    const emailVar = `(?:${emailVars.join('|')})(?:\\.(?:strip|lower|upper)\\(\\))*`;
    const isValidTuple = new RegExp(`^\\(\\s*${emailVar}\\s*,\\s*\\)$`).test(rawArg);
    const isValidList = new RegExp(`^\\[\\s*${emailVar}\\s*,?\\s*\\]$`).test(rawArg);
    const dictM = rawArg.match(new RegExp(`^\\{\\s*["']([a-zA-Z_]\\w*)["']\\s*:\\s*${emailVar}\\s*,?\\s*\\}$`));
    const isValidDict = !!dictM;
    const dictKey = dictM ? dictM[1] : '';

    // Match placeholder style strictly to parameter container (positional <-> tuple/list, named <-> dict with matching key!)
    const posSql = /^\s*select\b[\s\S]*\bfrom\s+(?:public\.)?users\b[\s\S]*\bwhere\s+(?:users\.)?email\s*=\s*(?:%s|\?|\$1)(?:\s+limit\s+\d+)?\s*;?\s*$/i.test(sqlStr);
    const namedSqlM = sqlStr.match(/^\s*select\b[\s\S]*\bfrom\s+(?:public\.)?users\b[\s\S]*\bwhere\s+(?:users\.)?email\s*=\s*(?:%\(([a-zA-Z_]\w*)\)s|:([a-zA-Z_]\w*))(?:\s+limit\s+\d+)?\s*;?\s*$/i);
    const namedKey = namedSqlM ? (namedSqlM[1] || namedSqlM[2]) : '';
    const pairedOk = (posSql && (isValidTuple || isValidList)) || (!!namedKey && isValidDict && namedKey === dictKey);
    return { ok: !unsafe && returnsResult && pairedOk, unsafe, returnsResult, hasParam: pairedOk };
  }

  // Real 4-Call Behavioral Python Sandbox for charge_order (#113 Idempotency — asserts ZERO duplicate charges c1=1, c2=1, c3=2!)
  export function evalIdempotency(src, ctx) {
    const { v } = getCtx(ctx);
    const c = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    if (!/def\s+charge_order\s*\(/.test(c)) return { ok: false, checksCache: false, storesCache: false };
    // Reject JS-only syntax or unquoted dict keys masquerading as Python
    if (/!==|===|&&|\|\||\{\s*[a-zA-Z_]\w*\s*:/.test(c)) return { ok: false, checksCache: false, storesCache: false };
    const lines = c.split('\n');
    const defIdx = lines.findIndex(l => /^\s*def\s+charge_order\s*\(/.test(l));
    if (defIdx === -1) return { ok: false, checksCache: false, storesCache: false };
    const body = lines.slice(defIdx + 1).filter(l => l.trim());
    const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;
    const js = [];

    const trExpr = ex => {
      let s = ex.trim();
      if (/\{[\s\S]*["']charge_id["']\s*:/.test(s)) return `__makeReceipt(key, (body && body.amount_cents) || ${v.pay.amount})`;
      return s
        .replace(/\(\s*headers\.get\s*\(\s*["']Idempotency-Key["']\s*\)\s+or\s+["']["']\s*\)\.strip\s*\(\s*\)/g, 'String((headers && headers["Idempotency-Key"]) || "").trim()')
        .replace(/headers\.get\s*\(\s*["']Idempotency-Key["']\s*(?:,\s*["']["']\s*)?\)\.strip\s*\(\s*\)/g, 'String((headers && headers["Idempotency-Key"]) || "").trim()')
        .replace(/PROCESSED_KEYS\.get\s*\(\s*([a-zA-Z_]\w*)\s*(?:,\s*None\s*)?\)/g, '(Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1) ? PROCESSED_KEYS[$1] : null)')
        .replace(/PROCESSED_KEYS\.setdefault\s*\(\s*([a-zA-Z_]\w*)\s*,\s*([^)]+)\)/g, '((__v => Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1) ? PROCESSED_KEYS[$1] : (PROCESSED_KEYS[$1] = __v))($2))')
        .replace(/body\.get\s*\(\s*["']amount_cents["']\s*,\s*(\d+)\s*\)/g, '((body && body.amount_cents) || $1)')
        .replace(/\bis\s+not\s+None\b/g, '!== null').replace(/\bis\s+None\b/g, '=== null')
        .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
        .replace(/\bnot\s+/g, '!')
        .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||');
    };
    const trCond = rawC => trExpr(
      rawC
        .replace(/([a-zA-Z_]\w*)\s+not\s+in\s+PROCESSED_KEYS/, '!Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1)')
        .replace(/([a-zA-Z_]\w*)\s+in\s+PROCESSED_KEYS/, 'Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1)')
    );
    const trRet = r => {
      const s = r.trim();
      const m = s.match(/^return\s*\(\s*(\d{3})\s*,\s*([\s\S]+)\s*\)$/) || s.match(/^return\s+(\d{3})\s*,\s*(.+)$/);
      return m ? `return [${m[1]}, ${trExpr(m[2])}];` : null;
    };
    const trStmt = st => {
      const s = st.trim();
      if (s === 'pass') return ';';
      const ret = trRet(s);
      if (ret) return ret;
      const setM = s.match(/^PROCESSED_KEYS\s*\[\s*([a-zA-Z_]\w*)\s*\]\s*=\s*(.+)$/);
      if (setM) return `PROCESSED_KEYS[${setM[1]}] = ${trExpr(setM[2])};`;
      const asgM = s.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
      if (asgM) return `var ${asgM[1]} = ${trExpr(asgM[2])};`;
      return null;
    };

    for (let i = 0; i < body.length; i++) {
      const t = body[i].trim(), ind = getInd(body[i]);
      if (/^try\s*:$/.test(t)) {
        const tryStmts = [];
        let j = i + 1;
        while (j < body.length && getInd(body[j]) > ind) {
          const inner = body[j].trim();
          const rm = inner.match(/^return\s+200\s*,\s*PROCESSED_KEYS\s*\[\s*([a-zA-Z_]\w*)\s*\]$/);
          if (rm) tryStmts.push(`if (!Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, ${rm[1]})) throw new Error("KeyError"); return [200, PROCESSED_KEYS[${rm[1]}]];`);
          else { const ts = trStmt(inner); if (ts) tryStmts.push(ts); }
          j++;
        }
        const excStmts = [];
        if (j < body.length && /^except\b.*:$/.test(body[j].trim())) {
          const eInd = getInd(body[j]); j++;
          while (j < body.length && getInd(body[j]) > eInd) {
            const ts = trStmt(body[j].trim()); if (ts) excStmts.push(ts);
            j++;
          }
        }
        js.push(`try { ${tryStmts.join(' ')} } catch (_) { ${excStmts.join(' ')} }`);
        i = j - 1;
        continue;
      }
      const ifIn = t.match(/^(if|elif)\s+(.+?)\s*:\s*(.+)$/);
      if (ifIn) {
        const inner = trStmt(ifIn[3]);
        if (inner) js.push(`${ifIn[1] === 'elif' ? 'else if' : 'if'} (${trCond(ifIn[2])}) { ${inner} }`);
        continue;
      }
      const ifBlk = t.match(/^(if|elif)\s+(.+?)\s*:$/);
      if (ifBlk) {
        const blk = [];
        let j = i + 1;
        while (j < body.length && getInd(body[j]) > ind) {
          const ts = trStmt(body[j].trim()); if (ts) blk.push(ts);
          j++;
        }
        js.push(`${ifBlk[1] === 'elif' ? 'else if' : 'if'} (${trCond(ifBlk[2])}) { ${blk.join(' ')} }`);
        i = j - 1;
        continue;
      }
      if (/^else\s*:\s*(.+)$/.test(t)) {
        const inner = trStmt(t.replace(/^else\s*:\s*/, ''));
        if (inner) js.push(`else { ${inner} }`);
        continue;
      }
      if (/^else\s*:$/.test(t)) {
        const blk = [];
        let j = i + 1;
        while (j < body.length && getInd(body[j]) > ind) {
          const ts = trStmt(body[j].trim()); if (ts) blk.push(ts);
          j++;
        }
        js.push(`else { ${blk.join(' ')} }`);
        i = j - 1;
        continue;
      }
      const ts = trStmt(t);
      if (ts) js.push(ts);
    }

    try {
      const runner = new Function('PROCESSED_KEYS', `
        let __charges = 0;
        const __makeReceipt = (k, amt) => { __charges++; return { ok: true, charge_id: "chg-" + k.slice(0, 6) + "-" + __charges, amount_cents: amt }; };
        function charge_order(headers, body) {
          ${js.join('\n')}
        }
        return { charge_order, charges: () => __charges };
      `);
      const cache = {};
      const env = runner(cache);
      const [s0] = env.charge_order({}, {}) || [];
      const [s1, r1] = env.charge_order({ 'Idempotency-Key': 'k-1' }, { amount_cents: v.pay.amount }) || [];
      const c1 = env.charges();
      const [s2, r2] = env.charge_order({ 'Idempotency-Key': 'k-1' }, { amount_cents: v.pay.amount }) || [];
      const c2 = env.charges();
      const [s3, r3] = env.charge_order({ 'Idempotency-Key': 'k-2' }, { amount_cents: v.pay.amount }) || [];
      const c3 = env.charges();
      const noDoubleCharge = c1 === 1 && c2 === 1 && c3 === 2;
      const ok = s0 === 400 && s1 === 200 && s2 === 200 && s3 === 200 && noDoubleCharge && !!r1?.charge_id && r1.charge_id === r2?.charge_id && r3?.charge_id !== r1.charge_id && Object.keys(cache).length === 2;
      return { ok, checksCache: noDoubleCharge && !!r1?.charge_id && r1.charge_id === r2?.charge_id, storesCache: Object.keys(cache).length >= 2, charges: { c1, c2, c3 } };
    } catch (_) {
      return { ok: false, checksCache: false, storesCache: false };
    }
  }

  export function evalIndexAndExplain(rawSql, hasIndex, ctx) {
    const { v } = getCtx(ctx);
    const cleaned = (rawSql || '').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return { kind: 'empty', ok: false, text: 'Enter EXPLAIN ANALYZE SELECT ... or CREATE INDEX ...' };
    const low = cleaned.toLowerCase();
    // CREATE INDEX on orders(user_id) — reject UNIQUE because customers have multiple orders!
    if (/^create\s+unique\s+index\b/.test(low)) {
      return { kind: 'index', ok: false, text: '✗ UNIQUE index rejected: one customer can place multiple orders, so orders.user_id is NOT unique! Remove UNIQUE -> CREATE INDEX idx_orders_user_id ON orders (user_id);' };
    }
    if (/^create\s+index\b/.test(low)) {
      const m = low.match(/^create\s+index\s+(?:concurrently\s+)?(?:if\s+not\s+exists\s+)?([a-z_][a-z0-9_]*)\s+on\s+(?:public\.)?orders\s*(?:using\s+btree\s*)?\(\s*user_id(?:\s+(?:asc|desc))?\s*(?:,\s*[a-z_][a-z0-9_]*(?:\s+(?:asc|desc))?)*\s*\)\s*;?$/);
      if (!m) {
        return { kind: 'index', ok: false, text: '✗ Index must target orders(user_id) — e.g. CREATE INDEX idx_orders_user_id ON orders (user_id);' };
      }
      return {
        kind: 'index', ok: true, indexName: m[1],
        text: `✓ CREATE INDEX (${m[1]} on public.orders(user_id))\nNow re-run EXPLAIN ANALYZE SELECT order_id, user_id, status FROM orders WHERE user_id = ${v.user.id}; to verify the query plan switches from Seq Scan to Index Scan!`
      };
    }
    // EXPLAIN [ANALYZE] SELECT ... FROM orders WHERE user_id = ...
    if (/^explain\b/.test(low)) {
      const hasOrders = /\bfrom\s+(?:public\.)?orders\b/.test(low);
      const hasUserFilter = /\bwhere\b[\s\S]*\buser_id\s*=/.test(low);
      if (!hasOrders || !hasUserFilter) {
        return { kind: 'explain', ok: false, text: `✗ Run EXPLAIN ANALYZE on a SELECT from orders filtered by user_id (e.g. WHERE user_id = ${v.user.id}).` };
      }
      if (!hasIndex) {
        return {
          kind: 'explain', ok: true, plan: 'seq',
          text:
            'QUERY PLAN (120,000 rows in public.orders — NO index on user_id)\n' +
            'Seq Scan on orders  (cost=0.00..4820.00 rows=4 width=44) (actual time=184.21..412.84 rows=2 loops=1)\n' +
            `  Filter: (user_id = ${v.user.id})\n` +
            '  Rows Removed by Filter: 119998\n' +
            'Execution Time: 412.84 ms  <-- Full table scan! Create a B-tree index on orders(user_id).'
        };
      }
      return {
        kind: 'explain', ok: true, plan: 'index',
        text:
          'QUERY PLAN (120,000 rows in public.orders — B-tree index active!)\n' +
          'Index Scan using idx_orders_user_id on orders  (cost=0.42..8.46 rows=4 width=44) (actual time=0.19..0.42 rows=2 loops=1)\n' +
          `  Index Cond: (user_id = ${v.user.id})\n` +
          'Execution Time: 0.42 ms  <-- 980x faster! Index Scan verified ✓'
      };
    }
    return { kind: 'other', ok: false, text: '' };
  }

  // Behavioral Multi-File Feature Evaluator (#118): JWT expiry (src/auth.py) + Cursor pagination (src/orders_repo.py) + Regression tests (tests/test_orders_api.py)
  export function evalMultiFileFeature(authSrc, repoSrc, testSrc) {
    const aClean = (authSrc || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const rClean = (repoSrc || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const tClean = (testSrc || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');

    // 1. Evaluate verify_jwt_claims(claims, now) behaviorally
    let authOk = false, authDetail = 'verify_jwt_claims must return 401 when claims["exp"] <= now (or missing exp)';
    let compiledAuthFn = null;
    try {
      const m = aClean.match(/def\s+verify_jwt_claims\s*\(\s*([a-z_]\w*)\s*,\s*([a-z_]\w*)\s*\)\s*:([\s\S]*)$/);
      if (m) {
        const [, pClaims, pNow, rawBody] = m;
        const lines = rawBody.split('\n');
        const bodyLines = [];
        for (const l of lines) {
          if (!l.trim()) continue;
          if (/^\S/.test(l)) break;
          bodyLines.push(l);
        }
        const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;
        const trExpr = ex => ex
          .replace(new RegExp(`\\b${pClaims}\\.get\\s*\\(\\s*["'](\\w+)["']\\s*(?:,\\s*([^)]+))?\\)`, 'g'), (_, k, dv) => `((${pClaims} && ${pClaims}["${k}"] !== undefined) ? ${pClaims}["${k}"] : (${dv || 'null'}))`)
          .replace(new RegExp(`\\b${pClaims}\\s*\\[\\s*["'](\\w+)["']\\s*\\]`, 'g'), `(${pClaims} ? ${pClaims}["$1"] : undefined)`)
          .replace(/\bis\s+not\s+None\b/g, '!== null').replace(/\bis\s+None\b/g, '=== null')
          .replace(/\bnot\s+/g, '!').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||')
          .replace(/\bNone\b/g, 'null').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false');
        const trRet = r => {
          const rm = r.trim().match(/^return\s*\(?\s*(\d{3})\s*,\s*([\s\S]+?)\s*\)?$/);
          return rm ? `return [${rm[1]}, ${trExpr(rm[2])}];` : null;
        };
        const js = [];
        for (let i = 0; i < bodyLines.length; i++) {
          const t = bodyLines[i].trim(), ind = getInd(bodyLines[i]);
          const inl = t.match(/^(if|elif)\s+(.+?)\s*:\s*(return\s+.+)$/);
          if (inl) { const r = trRet(inl[3]); if (r) js.push(`${inl[1] === 'elif' ? 'else if' : 'if'} (${trExpr(inl[2])}) { ${r} }`); continue; }
          const blk = t.match(/^(if|elif)\s+(.+?)\s*:$/);
          if (blk) {
            const st = []; let j = i + 1;
            while (j < bodyLines.length && getInd(bodyLines[j]) > ind) {
              const s = bodyLines[j].trim();
              const r = trRet(s);
              if (r) st.push(r);
              else { const am = s.match(/^([a-z_]\w*)\s*=\s*(.+)$/); if (am) st.push(`var ${am[1]} = ${trExpr(am[2])};`); }
              j++;
            }
            js.push(`${blk[1] === 'elif' ? 'else if' : 'if'} (${trExpr(blk[2])}) { ${st.join(' ')} }`);
            i = j - 1; continue;
          }
          const r = trRet(t);
          if (r) js.push(r);
          else { const am = t.match(/^([a-z_]\w*)\s*=\s*(.+)$/); if (am) js.push(`var ${am[1]} = ${trExpr(am[2])};`); }
        }
        compiledAuthFn = new Function(pClaims, pNow, js.join('\n'));
        const fn = compiledAuthFn;
        const [sNull] = fn(null, 1000) || [];
        const [sExp] = fn({ sub: 42, exp: 900 }, 1000) || [];
        const [sEq] = fn({ sub: 42, exp: 1000 }, 1000) || [];
        const [sOk] = fn({ sub: 42, exp: 2000 }, 1000) || [];
        const [sNoExp] = fn({ sub: 42 }, 1000) || [];
        if (sNull === 401 && sExp === 401 && sEq === 401 && sNoExp === 401 && sOk === 200) {
          authOk = true;
          authDetail = 'Missing/expired/boundary JWT rejected (401); valid JWT accepted (200)';
        } else {
          authDetail = `Expected null/missing/exp<=now->401 & valid->200 (got null=${sNull}, missing=${sNoExp}, exp<now=${sExp}, exp==now=${sEq}, valid=${sOk})`;
        }
      }
    } catch (_) {
      authDetail = 'Could not evaluate verify_jwt_claims — check Python syntax';
    }

    // 2. Evaluate list_orders_page(rows, cursor=0, limit=2) by ACTUALLY executing the translated Python body
    let repoOk = false, repoDetail = 'list_orders_page must filter rows with id > cursor and return at most limit rows';
    let compiledRepoFn = null;
    try {
      const m = rClean.match(/def\s+list_orders_page\s*\(\s*([a-z_]\w*)\s*,\s*([a-z_]\w*)(?:\s*=\s*[^,)]+)?\s*,\s*([a-z_]\w*)(?:\s*=\s*[^)]+)?\s*\)\s*:([\s\S]*)$/);
      if (m) {
        const [, pRows, pCur, pLim, rawBody] = m;
        const lines = rawBody.split('\n');
        const bodyLines = [];
        for (const l of lines) {
          if (!l.trim()) continue;
          if (/^\S/.test(l)) break;
          bodyLines.push(l);
        }
        const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;
        const trRowExpr = ex => ex
          .replace(/\b([a-z_]\w*)\.get\s*\(\s*["']id["']\s*(?:,\s*([^)]+))?\)/g, '($1 && $1.id !== undefined ? $1.id : ($2 || 0))')
          .replace(/\b([a-z_]\w*)\s*\[\s*["']id["']\s*\]/g, '($1.id)')
          .replace(/\bnot\s+/g, '!').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||')
          .replace(/\bNone\b/g, 'null').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false');
        const trVal = ex => {
          const s = ex.trim();
          // List comprehension with optional slice: [r for r in rows if cond][:limit]
          const compM = s.match(/^\[\s*([a-z_]\w*)\s+for\s+\1\s+in\s+([a-z_]\w*)(?:\s+if\s+(.+?))?\s*\](?:\s*\[\s*([^:\]]*)\s*:\s*([^\]]*)\s*\])?$/);
          if (compM) {
            const [, itemV, iterV, cond, slA, slB] = compM;
            let base = cond ? `${iterV}.filter(${itemV} => (${trRowExpr(cond)}))` : `${iterV}.slice()`;
            if (slA !== undefined || slB !== undefined) base += `.slice(${slA ? trRowExpr(slA) : 0}${slB ? ', ' + trRowExpr(slB) : ''})`;
            return base;
          }
          // Slice of variable: filtered[:limit] or rows[offset:offset+limit]
          const slM = s.match(/^([a-z_]\w*)\s*\[\s*([^:\]]*)\s*:\s*([^\]]*)\s*\]$/);
          if (slM) return `${slM[1]}.slice(${slM[2] ? trRowExpr(slM[2]) : 0}${slM[3] ? ', ' + trRowExpr(slM[3]) : ''})`;
          return trRowExpr(s);
        };
        const js = [];
        for (let i = 0; i < bodyLines.length; i++) {
          const t = bodyLines[i].trim(), ind = getInd(bodyLines[i]);
          if (/^return\s+/.test(t)) { js.push(`return ${trVal(t.slice(7))};`); continue; }
          const forM = t.match(/^for\s+([a-z_]\w*)\s+in\s+([a-z_]\w*)\s*:$/);
          if (forM) {
            const inner = [];
            let j = i + 1;
            while (j < bodyLines.length && getInd(bodyLines[j]) > ind) {
              const st = bodyLines[j].trim(), sind = getInd(bodyLines[j]);
              const ifM = st.match(/^if\s+(.+?)\s*:\s*(.*)$/);
              if (ifM) {
                if (ifM[2]) {
                  const act = ifM[2].trim();
                  if (act === 'break') inner.push(`if (${trRowExpr(ifM[1])}) break;`);
                  else if (act === 'continue') inner.push(`if (${trRowExpr(ifM[1])}) continue;`);
                  else { const ap = act.match(/^([a-z_]\w*)\.append\s*\((.+)\)$/); if (ap) inner.push(`if (${trRowExpr(ifM[1])}) ${ap[1]}.push(${trRowExpr(ap[2])});`); }
                } else {
                  const sub = []; let k = j + 1;
                  while (k < bodyLines.length && getInd(bodyLines[k]) > sind) {
                    const kt = bodyLines[k].trim();
                    if (kt === 'break') sub.push('break;');
                    else if (kt === 'continue') sub.push('continue;');
                    else { const ap = kt.match(/^([a-z_]\w*)\.append\s*\((.+)\)$/); if (ap) sub.push(`${ap[1]}.push(${trRowExpr(ap[2])});`); }
                    k++;
                  }
                  inner.push(`if (${trRowExpr(ifM[1])}) { ${sub.join(' ')} }`);
                  j = k - 1;
                }
              } else {
                const ap = st.match(/^([a-z_]\w*)\.append\s*\((.+)\)$/);
                if (ap) inner.push(`${ap[1]}.push(${trRowExpr(ap[2])});`);
              }
              j++;
            }
            js.push(`for (const ${forM[1]} of ${forM[2]}) { ${inner.join(' ')} }`);
            i = j - 1; continue;
          }
          const asg = t.match(/^([a-z_]\w*)\s*=\s*(.+)$/);
          if (asg) js.push(`var ${asg[1]} = ${trVal(asg[2])};`);
        }
        compiledRepoFn = new Function(pRows, `${pCur} = 0`, `${pLim} = 2`, js.join('\n'));
        const sample = [{ id: 101 }, { id: 102 }, { id: 103 }, { id: 104 }, { id: 105 }];
        const p1 = (compiledRepoFn(sample, 0, 2) || []).map(r => r.id);
        const p2 = (compiledRepoFn(sample, 102, 2) || []).map(r => r.id);
        const p3 = (compiledRepoFn(sample, 103, 2) || []).map(r => r.id);
        if (JSON.stringify(p1) === '[101,102]' && JSON.stringify(p2) === '[103,104]' && JSON.stringify(p3) === '[104,105]') {
          repoOk = true;
          repoDetail = 'cursor=0 -> [101,102], cursor=102 -> [103,104], cursor=103 -> [104,105] ✓';
        } else {
          repoDetail = `Got cursor=0 -> ${JSON.stringify(p1)}, cursor=102 -> ${JSON.stringify(p2)}, cursor=103 -> ${JSON.stringify(p3)}`;
        }
      }
    } catch (_) {
      repoDetail = 'Could not evaluate list_orders_page — check Python syntax';
    }

    // 3. Behaviorally execute tests/test_orders_api.py (zero hardcoded expected-value blacklists!)
    //    Clearly label unsupported offline Python syntax when real Python execution (Live PC) is needed.
    const buggyAuthFn = (claims, now) => (!claims || !claims.sub ? [401, { error: 'invalid token' }] : [200, claims]);
    const buggyRepoFn = (rows, cursor = 0, limit = 20) => (rows || []).slice(0, limit);
    const pyEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const trTestExpr = ex => {
      let s = ex.trim();
      // Balanced list comprehension: [r["id"] for r in <expr with nested [...] >]
      const lcHead = /^\[\s*([a-z_]\w*)\s*\[\s*["']([^"']+)["']\s*\]\s+for\s+\1\s+in\s+/;
      const hm = s.match(lcHead);
      if (hm && s.endsWith(']')) {
        const innerExpr = s.slice(hm[0].length, -1).trim();
        s = `(${trTestExpr(innerExpr)}).map(${hm[1]} => ${hm[1]}["${hm[2]}"])`;
      }
      // Keyword args cursor= / limit= inside list_orders_page calls
      s = s.replace(/\blist_orders_page\s*\(([\s\S]*?)\)/g, (_, inner) => {
        const cleaned = inner.replace(/\b(?:rows|cursor|limit)\s*=\s*/g, '');
        return `list_orders_page(${cleaned})`;
      });
      // Keyword args claims= / now= inside verify_jwt_claims calls
      s = s.replace(/\bverify_jwt_claims\s*\(([\s\S]*?)\)/g, (_, inner) => {
        const cleaned = inner.replace(/\b(?:claims|now)\s*=\s*/g, '');
        return `verify_jwt_claims(${cleaned})`;
      });
      s = s.replace(/\blen\s*\(([^)]+)\)/g, '($1).length');
      s = s.replace(/\bNone\b/g, 'null').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false');
      s = s.replace(/\bnot\s+/g, '!').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||');
      return s;
    };
    const compileOfflineTestSuite = srcText => {
      const lines = srcText.split('\n');
      const jsBody = [];
      let assertCount = 0, unsupported = false;
      for (let i = 0; i < lines.length; i++) {
        const raw = lines[i], t = raw.trim();
        if (!t || /^(?:from\s+\S+\s+import|import\s+|def\s+test_|@|pass\b)/.test(t)) continue;
        if (/^(?:class\s+|with\s+|try:|except|for\s+|while\s+|if\s+|raise\s+|yield\b)/.test(t)) { unsupported = true; continue; }
        // Tuple unpack assignment: st, body = expr
        const tupM = t.match(/^([a-z_]\w*)\s*,\s*([a-z_]\w*)\s*=\s*(.+)$/);
        if (tupM) {
          jsBody.push(`var [${tupM[1]}, ${tupM[2]}] = ${trTestExpr(tupM[3])};`);
          continue;
        }
        // Simple variable assignment: x = expr
        const asgM = t.match(/^([a-z_]\w*)\s*=\s*(.+)$/);
        if (asgM && !t.startsWith('assert ')) {
          jsBody.push(`var ${asgM[1]} = ${trTestExpr(asgM[2])};`);
          continue;
        }
        if (t.startsWith('assert ')) {
          assertCount++;
          const expr = t.slice(7).trim();
          const eqM = expr.match(/^([\s\S]+?)\s*(==|!=)\s*([\s\S]+)$/);
          if (eqM) {
            const op = eqM[2] === '==' ? '' : '!';
            jsBody.push(`if (${op}!__eq(${trTestExpr(eqM[1])}, ${trTestExpr(eqM[3])})) throw new Error("Assertion failed: " + ${JSON.stringify(t)});`);
          } else {
            const inM = expr.match(/^([\s\S]+?)\s+(not\s+in|in)\s*\(([^)]+)\)$/);
            if (inM) {
              const neg = inM[2].startsWith('not');
              jsBody.push(`if (${neg ? '' : '!'}[${trTestExpr(inM[3])}].some(v => __eq(v, ${trTestExpr(inM[1])}))) throw new Error("Assertion failed: " + ${JSON.stringify(t)});`);
            } else {
              jsBody.push(`if (!(${trTestExpr(expr)})) throw new Error("Assertion failed: " + ${JSON.stringify(t)});`);
            }
          }
          continue;
        }
        unsupported = true;
      }
      if (!assertCount) return { runnable: false, unsupported, assertCount };
      try {
        const runner = new Function('verify_jwt_claims', 'list_orders_page', '__eq', jsBody.join('\n'));
        return { runnable: true, unsupported, assertCount, runner };
      } catch (_) {
        return { runnable: false, unsupported: true, assertCount };
      }
    };

    const hasExpCall = /\bverify_jwt_claims\s*\(/.test(tClean);
    const hasCursorCall = /\blist_orders_page\s*\(/.test(tClean);
    const hasAssert = /\bassert\b/.test(tClean);
    let testsOk = false, testDetail = '', offlineUnsupported = false;

    if (!hasExpCall || !hasCursorCall || !hasAssert) {
      testDetail = !hasExpCall
        ? 'Add a test in tests/test_orders_api.py calling verify_jwt_claims with an expired exp and asserting == 401'
        : !hasCursorCall
          ? 'Add a test in tests/test_orders_api.py calling list_orders_page with a cursor and asserting the next page'
          : 'Add assert statements in tests/test_orders_api.py verifying both expired JWT and cursor pagination';
    } else if (compiledAuthFn && compiledRepoFn) {
      const suite = compileOfflineTestSuite(tClean);
      if (suite.runnable && !suite.unsupported) {
        let fixedErr = null, caughtJwt = false, caughtCursor = false;
        try { suite.runner(compiledAuthFn, compiledRepoFn, pyEq); } catch (e) { fixedErr = e.message; }
        if (fixedErr) {
          testsOk = false;
          testDetail = `AssertionError: ${fixedErr}`;
        } else {
          try { suite.runner(buggyAuthFn, compiledRepoFn, pyEq); } catch (_) { caughtJwt = true; }
          try { suite.runner(compiledAuthFn, buggyRepoFn, pyEq); } catch (_) { caughtCursor = true; }
          if (!caughtJwt) {
            testsOk = false;
            testDetail = 'tests/test_orders_api.py passed even when JWT expiry was broken — assert an expired token returns 401!';
          } else if (!caughtCursor) {
            testsOk = false;
            testDetail = 'tests/test_orders_api.py passed even when cursor pagination was broken — assert list_orders_page advances past cursor!';
          } else {
            testsOk = true;
            testDetail = `Executed ${suite.assertCount} assertion(s) + mutation checks (expired JWT & cursor regressions both caught ✓)`;
          }
        }
      } else {
        offlineUnsupported = true;
        testsOk = false;
        testDetail = 'Offline verification unsupported for this Python test syntax — launch OrderFlow Live PC for real Python execution (or use direct assert statements offline).';
      }
    } else {
      testDetail = 'Fix src/auth.py and src/orders_repo.py first so regression tests can execute against them.';
    }

    const results = [
      { name: 'test_jwt_expiry_enforcement (src/auth.py)', pass: authOk, detail: authDetail },
      { name: 'test_cursor_pagination (src/orders_repo.py)', pass: repoOk, detail: repoDetail },
      { name: offlineUnsupported ? 'test_regression_suite (Offline Unsupported — Use Live PC)' : 'test_regression_suite_coverage (tests/test_orders_api.py)', pass: testsOk, detail: testDetail }
    ];
    return { ok: authOk && repoOk && testsOk, authOk, repoOk, testsOk, offlineUnsupported, results };
  }

  // Behavioral Async/Await Evaluator (#119 Node.js) — dynamic inputs + asserts fetchOrderAsync is called!
  export async function evalNodeAsync(src) {
    const clean = (src || '').replace(/\r/g, '').replace(/^\s*export\s+/gm, '');
    if (!/(?:async\s+function\s+getReceiptSummary\b|(?:const|let|var)\s+getReceiptSummary\s*=\s*async\b)/.test(clean)) {
      return { ok: false, results: [{ name: 'test_async_signature', pass: false, detail: 'Keep async function getReceiptSummary(orderId, fetchOrderAsync) (or export const getReceiptSummary = async ...)' }] };
    }
    try {
      const factory = new Function(`${clean}\nreturn getReceiptSummary;`);
      const fn = factory();
      let calls = 0;
      const dynId = 'O-' + (1000 + Math.floor(Math.random() * 8999));
      const dynTotal = 9900 + Math.floor(Math.random() * 50) * 100;
      const rOk = await fn(dynId, async id => { calls++; return { id, totalCents: dynTotal }; });
      const passOk = calls === 1 && !!rOk && rOk.ok === true && rOk.status === 200 && rOk.totalCents === dynTotal;
      let passErr = false, errDetail = 'Unhandled rejection — wrap await fetchOrderAsync(orderId) in try/catch and return { ok: false, status: 502 }';
      try {
        let errCalls = 0;
        const rErr = await fn('O-902', () => { errCalls++; const p = Promise.reject(new Error('upstream timeout')); p.catch(() => {}); return p; });
        if (errCalls === 1 && rErr && rErr.ok === false && (rErr.status === 502 || rErr.status === 503 || rErr.status === 500)) {
          passErr = true;
          errDetail = `Rejected promise caught cleanly -> status ${rErr.status}`;
        } else {
          errDetail = `Expected fetchOrderAsync to be called and return { ok: false, status: 502 } on rejection, got ${JSON.stringify(rErr)}`;
        }
      } catch (e) {
        errDetail = `UnhandledPromiseRejection: ${e.message}`;
      }
      const results = [
        { name: 'test_awaited_order_total', pass: passOk, detail: passOk ? `Awaited dynamic async order (${dynId} -> ${dynTotal}) ✓` : `FAIL: calls=${calls}, got ${JSON.stringify(rOk)} (must await fetchOrderAsync(orderId), no hardcoded fixtures!)` },
        { name: 'test_caught_rejection_502', pass: passErr, detail: errDetail }
      ];
      return { ok: passOk && passErr, results };
    } catch (e) {
      return { ok: false, results: [{ name: 'test_syntax', pass: false, detail: 'SyntaxError: ' + e.message }] };
    }
  }

  // Behavioral Redis Cache-Aside & Invalidation Evaluator (#120) — strips dead code after return + supports TTL vars, px=, expire()
  export function evalRedisCache(src) {
    const clean = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const hasGetFn = /def\s+get_user_plan\s*\(/.test(clean);
    const hasUpgFn = /def\s+upgrade_user_plan\s*\(/.test(clean);
    if (!hasGetFn || !hasUpgFn) return { ok: false, hasTtl: false, invalidates: false, reason: 'Keep both get_user_plan and upgrade_user_plan functions.' };
    // Extract module-level positive numeric constants (e.g. TTL = 300)
    const ttlConsts = new Set();
    for (const cm of clean.matchAll(/^\s*([A-Za-z_]\w*)\s*=\s*([1-9]\d*)\s*$/gm)) ttlConsts.add(cm[1]);
    const trimAfterTopReturn = fnBlock => {
      const lines = fnBlock.split('\n');
      const defInd = (lines[0].match(/^([ \t]*)/) || ['', ''])[1].length;
      const out = [lines[0]];
      for (let i = 1; i < lines.length; i++) {
        const l = lines[i];
        if (!l.trim()) continue;
        const ind = (l.match(/^([ \t]*)/) || ['', ''])[1].replace(/\t/g, '    ').length;
        if (ind <= defInd) break;
        out.push(l);
        if (ind === defInd + 4 && /^\s*return\b/.test(l)) break;
      }
      return out.join('\n');
    };
    const rawGet = (clean.match(/def\s+get_user_plan[\s\S]*?(?=\ndef\s+|$)/) || [''])[0];
    const rawUpg = (clean.match(/def\s+upgrade_user_plan[\s\S]*?(?=\ndef\s+|$)/) || [''])[0];
    // Collect local positive numeric constants inside get_user_plan too
    for (const cm of rawGet.matchAll(/^\s+([A-Za-z_]\w*)\s*=\s*([1-9]\d*)\s*$/gm)) ttlConsts.add(cm[1]);
    const ttlPat = ttlConsts.size ? `(?:[1-9]\\d*|${Array.from(ttlConsts).join('|')})` : '[1-9]\\d*';
    const getBody = trimAfterTopReturn(rawGet);
    const upgBody = trimAfterTopReturn(rawUpg);
    const hasTtl = new RegExp(`\\bredis\\.setex\\s*\\(\\s*[^,]+,\\s*${ttlPat}\\s*,`).test(getBody)
      || new RegExp(`\\bredis\\.set\\s*\\([^)]*\\b(?:ex|px)\\s*=\\s*${ttlPat}`).test(getBody)
      || (/\bredis\.set\s*\(/.test(getBody) && new RegExp(`\\bredis\\.expire\\s*\\(\\s*[^,]+,\\s*${ttlPat}\\s*\\)`).test(getBody));
    const updatesDb = /\bdb\.update_plan\s*\(/.test(upgBody);
    const keyPat = `(?:f["']plan:\\{user_id\\}["']|["']plan:["']\\s*\\+\\s*str\\s*\\(\\s*user_id\\s*\\)|key)`;
    const invalidates = new RegExp(`\\bredis\\.delete\\s*\\(\\s*${keyPat}\\s*\\)`).test(upgBody)
      || new RegExp(`\\bredis\\.setex\\s*\\(\\s*${keyPat}\\s*,\\s*${ttlPat}\\s*,\\s*new_plan\\s*\\)`).test(upgBody)
      || new RegExp(`\\bredis\\.set\\s*\\(\\s*${keyPat}\\s*,\\s*new_plan\\s*,\\s*(?:ex|px)\\s*=\\s*${ttlPat}\\s*\\)`).test(upgBody);
    const reasons = [];
    if (!hasTtl) reasons.push('Set a reachable positive TTL in get_user_plan: redis.setex(key, 300, plan), redis.set(key, plan, ex=300), or redis.expire(key, 300)');
    if (!updatesDb) reasons.push('Keep db.update_plan(user_id, new_plan) in upgrade_user_plan');
    if (!invalidates) reasons.push('Invalidate stale cache in upgrade_user_plan (before any return): redis.delete(f"plan:{user_id}")');
    return { ok: hasTtl && updatesDb && invalidates, hasTtl, invalidates, reasons };
  }

  // Structural + Least-Privilege AWS IAM S3 Policy Evaluator (#121)
  export function evalCloudIam(src, ctx) {
    let doc;
    try { doc = JSON.parse(src || ''); } catch (e) { return { ok: false, reasons: ['Invalid JSON: ' + e.message] }; }
    const rawStmt = doc?.Statement;
    const stmts = Array.isArray(rawStmt) ? rawStmt : (rawStmt && typeof rawStmt === 'object' ? [rawStmt] : []);
    if (!stmts.length) return { ok: false, reasons: ['Policy must contain a non-empty "Statement" array or object.'] };
    const toArr = v => Array.isArray(v) ? v : (typeof v === 'string' ? [v] : []);
    const targetRes = 'arn:aws:s3:::orderflow-invoices/receipts/*';
    const requestedObj = (ctx && ctx.resource) || 'arn:aws:s3:::orderflow-invoices/receipts/inv-402.pdf';
    const iamMatch = (pattern, target) => {
      const rx = new RegExp('^' + String(pattern).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i');
      return rx.test(target);
    };
    const reasons = [];
    let allowsGet = false, deniesGet = false, overbroad = false;
    for (const st of stmts) {
      const eff = String(st?.Effect || '');
      const acts = toArr(st?.Action).map(a => a.trim());
      const ress = toArr(st?.Resource).map(r => r.trim());
      const matchesGet = acts.some(a => iamMatch(a, 's3:GetObject'));
      const matchesRequested = ress.some(r => iamMatch(r, requestedObj));
      if (eff === 'Deny' && matchesGet && matchesRequested) deniesGet = true;
      if (eff === 'Allow') {
        // Least privilege: reject wildcards, destructive/write actions, or access outside target receipts prefix / exact object
        const badAct = acts.some(a => a === '*' || a.includes('*') || a.toLowerCase() !== 's3:getobject');
        const badRes = ress.some(r => r === '*' || (r !== targetRes && r !== requestedObj));
        if (badAct || badRes) overbroad = true;
        if (acts.some(a => a.toLowerCase() === 's3:getobject') && matchesRequested) allowsGet = true;
      }
    }
    if (deniesGet) reasons.push(`Explicit Deny overrides Allow in AWS IAM — access to ${requestedObj} is explicitly denied.`);
    if (overbroad) reasons.push(`Least-privilege violation: grant ONLY "s3:GetObject" on Resource "${targetRes}" (or exact "${requestedObj}") with no wildcards or destructive actions.`);
    if (!allowsGet) reasons.push(`Allow "s3:GetObject" for Resource "${targetRes}" (covering ${requestedObj}).`);
    return { ok: allowsGet && !deniesGet && !overbroad, allowsGet, deniesGet, overbroad, requestedObj, reasons };
  }

  // Behavioral React Hooks Evaluator (#122: multi-useState hook array + Object.freeze immutability + useEffect deps)
  export async function evalReactFix(code) {
    const clean = (code || '').replace(/\r/g, '');
    if (!/(?:function\s+createCartPanel\s*\(|(?:const|let|var)\s+createCartPanel\s*=)/.test(clean)) {
      return { ok: false, results: [{ name: 'test_export', pass: false, detail: 'Keep export function createCartPanel(React, fetchOrders)' }] };
    }
    const body = clean.replace(/\bexport\s+default\s+/g, '').replace(/\bexport\s+/g, '');
    try {
      const factory = new Function(`${body}\nreturn createCartPanel;`)();
      const states = [];
      const effects = [];
      let hookIdx = 0, effIdx = 0, renders = 0, fetchCalls = 0;
      const ReactMock = {
        useState(initial) {
          const idx = hookIdx++;
          if (!(idx in states)) states[idx] = typeof initial === 'function' ? initial() : initial;
          const setState = next => {
            const cur = states[idx];
            const resolved = typeof next === 'function' ? next(cur) : next;
            if (Object.is(resolved, cur)) return;
            states[idx] = Array.isArray(resolved) ? Object.freeze([...resolved]) : resolved;
            renders++;
          };
          return [states[idx], setState];
        },
        useEffect(fn, deps) {
          const idx = effIdx++;
          const prev = effects[idx];
          const changed = !prev || deps === undefined || (Array.isArray(deps) && (!Array.isArray(prev) || deps.some((d, i) => !Object.is(d, prev[i]))));
          if (changed) {
            effects[idx] = deps;
            fn();
          }
        }
      };
      const fetchOrders = async () => { fetchCalls++; return Object.freeze([{ id: 1, name: 'Keyboard' }]); };
      const Comp = factory(ReactMock, fetchOrders);
      const runRender = () => { hookIdx = 0; effIdx = 0; return Comp(); };
      runRender();
      await Promise.resolve();
      await Promise.resolve();
      runRender();
      const view = runRender();
      const noLoop = fetchCalls === 1;
      const prevItemsRef = view.items;
      const prevLen = Array.isArray(prevItemsRef) ? prevItemsRef.length : 0;
      const beforeRenders = renders;
      let mutatedErr = '';
      try {
        view.addItem({ id: 2, name: 'Mouse' });
      } catch (e) {
        mutatedErr = 'In-place mutation detected (items.push on frozen state)! Use setItems(prev => [...prev, newItem]).';
      }
      const afterView = runRender();
      const immutableOk = !mutatedErr && prevItemsRef.length === prevLen && renders > beforeRenders && Array.isArray(afterView.items) && afterView.items.length === 2 && afterView.items.some(x => x && x.name === 'Mouse');
      return {
        ok: noLoop && immutableOk,
        noLoop,
        immutableOk,
        results: [
          { name: 'test_useEffect_runs_once', pass: noLoop, detail: noLoop ? 'useEffect ran 1 time across 3 renders (no infinite API loop ✓)' : `FAIL: fetchOrders called ${fetchCalls} times across 3 renders — add [] dependency array to useEffect(..., [])!` },
          { name: 'test_immutable_state_update', pass: immutableOk, detail: immutableOk ? 'addItem passed a new array reference without mutating state -> React re-rendered with 2 items ✓' : (mutatedErr || 'FAIL: React skipped re-render because items.push() mutated the same array reference! Use setItems(prev => [...prev, newItem]).') }
        ]
      };
    } catch (e) {
      return { ok: false, results: [{ name: 'test_syntax', pass: false, detail: 'Error: ' + e.message }] };
    }
  }

  // Behavioral Express / REST Middleware Pipeline Evaluator (#123 — variadic handlers + isolated requireAuth + dynamic payload)
  export function evalExpressMiddleware(code) {
    const clean = (code || '').replace(/\r/g, '');
    const hasAuth = /(?:function\s+requireAuth\s*\(|(?:const|let|var)\s+requireAuth\s*=)/.test(clean);
    const hasApp = /(?:function\s+buildOrdersApp\s*\(|(?:const|let|var)\s+buildOrdersApp\s*=)/.test(clean);
    if (!hasAuth || !hasApp) {
      return { ok: false, results: [{ name: 'test_exports', pass: false, detail: 'Keep both export function requireAuth and export function buildOrdersApp.' }] };
    }
    const body = clean.replace(/\bexport\s+default\s+/g, '').replace(/\bexport\s+/g, '');
    try {
      const mod = new Function(`${body}\nreturn { requireAuth, buildOrdersApp };`)();
      // 1. Test requireAuth in isolation so an empty requireAuth cannot cheat!
      let isoStatus = 0, isoNext = false;
      mod.requireAuth(
        { headers: {} },
        { status(c) { isoStatus = c; return this; }, json() { return this; } },
        () => { isoNext = true; }
      );
      const isoAuthOk = isoStatus === 401 && !isoNext;

      const runReq = (headers, rawBody) => {
        const stack = [];
        const app = {
          use(...args) {
            args.flat().filter(f => typeof f === 'function').forEach(fn => stack.push({ method: 'USE', path: '*', fn }));
          },
          post(path, ...args) {
            args.flat().filter(f => typeof f === 'function').forEach(fn => stack.push({ method: 'POST', path, fn }));
          }
        };
        const jsonParser = (req, _res, next) => {
          try { req.body = JSON.parse(req.rawBody || '{}'); } catch (_) { req.body = {}; }
          next();
        };
        mod.buildOrdersApp(app, jsonParser);
        let status = 200, sent = null, sends = 0, headersErr = false;
        const req = { method: 'POST', path: '/api/orders', headers, rawBody };
        const res = {
          status(c) { if (sends > 0) headersErr = true; status = c; return this; },
          json(obj) { sends++; if (sends > 1) headersErr = true; sent = obj; return this; }
        };
        let idx = 0;
        const next = () => {
          while (idx < stack.length) {
            const layer = stack[idx++];
            if (layer.method === 'USE' || (layer.method === 'POST' && layer.path === req.path)) {
              layer.fn(req, res, next);
              return;
            }
          }
        };
        try { next(); } catch (e) { return { status: 500, sent: null, headersErr: false, err: e.message }; }
        return { status, sent, headersErr, sends, err: '' };
      };
      const dynItem = 'Headset-' + (100 + Math.floor(Math.random() * 899));
      const unauth = runReq({}, JSON.stringify({ item: dynItem }));
      const auth = runReq({ authorization: 'Bearer dev-token' }, JSON.stringify({ item: dynItem }));
      const unauthOk = isoAuthOk && !unauth.err && !unauth.headersErr && unauth.status === 401 && unauth.sends === 1;
      const authOk = !auth.err && !auth.headersErr && auth.status === 201 && auth.sent?.item === dynItem && auth.sent?.user === 42;
      return {
        ok: unauthOk && authOk,
        unauthOk,
        authOk,
        results: [
          { name: 'test_unauth_401_short_circuit', pass: unauthOk, detail: unauthOk ? 'requireAuth blocked unauthenticated POST /api/orders with 401 and zero fallthrough ✓' : (!isoAuthOk ? 'FAIL: requireAuth itself did not return 401 without calling next() when Authorization header is missing!' : unauth.headersErr ? 'FAIL: ERR_HTTP_HEADERS_SENT! requireAuth forgot `return` before res.status(401) so next() still ran!' : `FAIL: expected 401 before route ran (got status=${unauth.status}, err=${unauth.err || 'none'}) — register requireAuth BEFORE route handler!`) },
          { name: 'test_auth_json_201', pass: authOk, detail: authOk ? `Authenticated POST /api/orders parsed dynamic body (${dynItem}) & req.user.id -> 201 Created ✓` : `FAIL: expected 201 with parsed dynamic item "${dynItem}" (got status=${auth.status}, body=${JSON.stringify(auth.sent)}) — register jsonParser BEFORE route handler and read req.body.item!` }
        ]
      };
    } catch (e) {
      return { ok: false, results: [{ name: 'test_syntax', pass: false, detail: 'SyntaxError: ' + e.message }] };
    }
  }

  // Structural + Safety SQL Schema Migration Evaluator (#124)
  export function evalDbMigration(sql) {
    const clean = (sql || '').replace(/\r/g, '').replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (!clean) return { ok: false, reasons: ['Migration SQL is empty.'] };
    const destructive = /\b(drop\s+table|truncate\s+table|delete\s+from|update\s+(?:public\.)?["']?users["']?)\b/i.test(clean);
    const hasAlter = /\balter\s+table\s+(?:public\.)?["']?users["']?\s+add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?["']?phone["']?\s+(?:text|varchar(?:\s*\(\s*\d+\s*\))?|char(?:\s*\(\s*\d+\s*\))?)/i.test(clean);
    const hasNotNull = /\bnot\s+null\b/i.test(clean);
    const hasDefault = /\bdefault\s+(?:''|""|'[^']*'|"[^"]*"|null)/i.test(clean);
    const unsafeNotNull = hasNotNull && !/\bdefault\s+(?:''|""|'[^']*'|"[^"]*")/i.test(clean);
    const reasons = [];
    if (destructive) reasons.push('BLOCKED: Destructive DROP/TRUNCATE/DELETE/UPDATE statements modify or wipe existing production users!');
    if (!hasAlter) reasons.push('Add `ALTER TABLE users ADD COLUMN phone TEXT ...;`');
    if (unsafeNotNull) reasons.push('Cannot add `NOT NULL` to a populated table without a non-null `DEFAULT \'\'` (crashes existing rows in SQLite/Postgres!).');
    return { ok: !destructive && hasAlter && !unsafeNotNull, destructive, hasAlter, hasDefault, unsafeNotNull, reasons };
  }

  // Behavioral + Strict TypeScript Evaluator (#125: arrow/fn support, strict return check, true discriminated union, dynamic amounts)
  export function evalTypeScript(code) {
    const clean = (code || '').replace(/\r/g, '');
    const noComments = clean.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
    const usesAny = /:\s*any\b|\bas\s+any\b/.test(noComments);
    const sigM = noComments.match(/(?:function\s+netPaidCents\s*\(\s*[a-zA-Z_$][\w$]*\s*:\s*OrderInput\s*\)(?:\s*:\s*([A-Za-z_$][\w$|\s]*))?|(?:const|let|var)\s+netPaidCents\s*=\s*\(\s*[a-zA-Z_$][\w$]*\s*:\s*OrderInput\s*\)(?:\s*:\s*([A-Za-z_$][\w$|\s]*))?\s*=>)/);
    const typedParam = !!sigM;
    const retAnn = sigM ? String(sigM[1] || sigM[2] || '').trim() : '';
    const badRetAnn = !!retAnn && retAnn !== 'number';
    const badLitAssign = /:\s*string\s*=\s*-?\d+\b|:\s*number\s*=\s*["'`]/.test(noComments);
    const strictOk = !usesAny && typedParam && !badRetAnn && !badLitAssign;
    const results = [
      {
        name: 'test_strict_no_any',
        pass: strictOk,
        detail: strictOk
          ? 'Strict TypeScript signature `order: OrderInput` -> `number` (zero `any` ✓)'
          : badRetAnn
            ? `FAIL: Return type annotation is \`${retAnn}\`, expected \`number\`!`
            : badLitAssign
              ? 'FAIL: Type mismatch — cannot assign a number literal to a `string` variable (or string to `number`)!'
              : 'FAIL: Replace `order: any` with `order: OrderInput` and avoid `any`.'
      }
    ];
    // Strip TypeScript interface/type declarations (including multi-member `{ ... } | { ... }` unions) & annotations
    const jsBody = noComments
      .replace(/\b(?:export\s+)?interface\s+\w+\s*\{[^}]*\}/g, '')
      .replace(/\b(?:export\s+)?type\s+\w+\s*=\s*(?:[^;{]|\{[^}]*\})*;?/g, '')
      .replace(/\bexport\s+/g, '')
      .replace(/(function\s+netPaidCents\s*\(\s*[a-zA-Z_$][\w$]*)\s*:\s*[A-Za-z0-9_|"' \[\]?<>]+(\))\s*(?::\s*[A-Za-z0-9_|"' \[\]?<>]+)?/g, '$1$2')
      .replace(/((?:const|let|var)\s+netPaidCents\s*=\s*\(\s*[a-zA-Z_$][\w$]*)\s*:\s*[A-Za-z0-9_|"' \[\]?<>]+(\))\s*(?::\s*[A-Za-z0-9_|"' \[\]?<>]+)?(\s*=>)/g, '$1$2$3')
      .replace(/(\b(?:const|let|var)\s+[a-zA-Z_$][\w$]*)\s*:\s*[A-Za-z0-9_|"' \[\]?<>]+(?=\s*=)/g, '$1');
    try {
      const fn = new Function(`${jsBody}\nreturn netPaidCents;`)();
      const paidDisc = fn({ id: 'O-1', subtotalCents: 10000, status: 'paid', discount: { percent: 15 } });
      const paidNoDisc = fn({ id: 'O-2', subtotalCents: 10000, status: 'paid' });
      const dynSub = 15000 + Math.floor(Math.random() * 40) * 100;
      const paidDyn = fn({ id: 'O-DYN', subtotalCents: dynSub, status: 'paid', discount: { percent: 20 } });
      const refunded = fn({ id: 'O-3', status: 'refunded', refundedAt: '2026-12-28T10:00:00Z' });
      const pending = fn({ id: 'O-4', status: 'pending' });
      const okDisc = paidDisc === 8500 && paidDyn === Math.round(dynSub * 0.8);
      const okNoDisc = paidNoDisc === 10000;
      const okStatus = refunded === 0 && pending === 0;
      results.push(
        { name: 'test_optional_discount_narrowing', pass: okDisc && okNoDisc, detail: okDisc && okNoDisc ? `Handled present (8500), dynamic (${paidDyn}), and omitted discount (10000) ✓` : `FAIL: paid+15%=${paidDisc} (want 8500), paid+no-discount=${paidNoDisc} (want 10000) — use order.discount?.percent ?? 0` },
        { name: 'test_discriminated_union_status', pass: okStatus, detail: okStatus ? 'Discriminated union narrowed cleanly: refunded & pending returned 0 ✓' : `FAIL: refunded=${refunded}, pending=${pending} (want 0) — check if (order.status !== "paid") return 0;` }
      );
      return { ok: strictOk && okDisc && okNoDisc && okStatus, usesAny, typedParam, okDisc, okNoDisc, okStatus, results };
    } catch (e) {
      results.push({ name: 'test_runtime', pass: false, detail: 'Runtime/TypeError: ' + e.message });
      return { ok: false, usesAny, typedParam, results };
    }
  }

  export function diffLines(aTxt, bTxt) {
    const a = aTxt.replace(/\r/g, '').split('\n'), b = bTxt.replace(/\r/g, '').split('\n');
    const out = [{ type: 'hunk', text: `@@ -1,${a.length} +1,${b.length} @@ src/cart.py` }];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] === b[i] && a[i] !== undefined) out.push({ type: 'ctx', l1: i + 1, l2: i + 1, text: ' ' + a[i] });
      else {
        if (a[i] !== undefined) out.push({ type: 'del', l1: i + 1, text: '-' + a[i] });
        if (b[i] !== undefined) out.push({ type: 'add', l2: i + 1, text: '+' + b[i] });
      }
    }
    return out;
  }

  export function rubricOf(t, ctx) {
    const { v } = getCtx(ctx);
    const s = (t || '').toLowerCase();
    const uidRx = new RegExp(`\\b(401|403|422|429|500|200|log|trace|error|exit|port|status|nslookup|tcp|select|id\\s*=?\\s*${v.user.id}|conflict|leak|fail|p1|${v.git.sha})\\b`);
    return {
      evidence: uidRx.test(s),
      cause: /\b(because|cause|missing|string|integer|number|type|mutable|default|busy|occupied|unscoped|token|header|zip|branch|shared|idor|owner|revert|sqli|injection|idempoten|n\+1)\b/.test(s),
      change: /\b(fix|fixed|chang|updat|add|added|remov|resolv|set|map|mapped|switch|clon|merg|unlock|rebuilt|rebuild|revert|patch|parameteriz|cach|cte|window)\b/.test(s),
      verify: /\b(verif|pass|passed|test|pytest|200|403|healthy|running|check|confirm|1 row|row|clean|replay|14\s*ms)\b/.test(s)
    };
  }

  function defenseDone(m) {
    const a = S.defenseAns[m] || {};
    return MISSIONS[m].defense.every((q, i) => a[i] === q.answer);
  }
