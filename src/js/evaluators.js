  function evalCompose(src) {
    const clean = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const lines = clean.split('\n');
    const dp = V.docker.port, df = V.docker.freePort, de = V.docker.env;

    // Extract only the indented block belonging to api-service:
    const svcIdx = lines.findIndex(l => /^([ \t]*)api-service\s*:\s*$/.test(l));
    if (svcIdx === -1) return { ok: false, hp: 0, reasons: ['api-service missing'] };
    const svcIndent = (lines[svcIdx].match(/^([ \t]*)/) || ['', ''])[1].length;
    const svcLines = [];
    for (let i = svcIdx + 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const ind = (lines[i].match(/^([ \t]*)/) || ['', ''])[1].length;
      if (ind <= svcIndent) break;
      svcLines.push(lines[i]);
    }

    // Parse ports: block inside api-service (block list, flow array, host-bound IP, /tcp, or long syntax)
    let hp = 0, cp = 0, foundPort = false;
    const parsePortSpec = spec => {
      const s = spec.trim().replace(/^["']|["']$/g, '').replace(/\/(?:tcp|udp)$/i, '');
      const m = s.match(/^(?:(?:\d{1,3}\.){3}\d{1,3}:)?(\d+):(\d+)$/);
      return m ? [Number(m[1]), Number(m[2])] : null;
    };
    const pi = svcLines.findIndex(l => /^([ \t]*)ports\s*:/.test(l));
    if (pi !== -1) {
      const pLine = svcLines[pi];
      const flowM = pLine.match(/ports\s*:\s*\[([^\]]+)\]/);
      if (flowM) {
        for (const item of flowM[1].split(',')) {
          const pair = parsePortSpec(item);
          if (pair) { [hp, cp] = pair; foundPort = true; break; }
        }
      } else {
        const pInd = (pLine.match(/^([ \t]*)/) || ['', ''])[1].length;
        let longPub = 0, longTgt = 0;
        for (let i = pi + 1; i < svcLines.length; i++) {
          const ind = (svcLines[i].match(/^([ \t]*)/) || ['', ''])[1].length;
          if (ind <= pInd) break;
          const lm = svcLines[i].match(/^\s*-\s*(.+)$/);
          if (lm) {
            const pair = parsePortSpec(lm[1]);
            if (pair) { [hp, cp] = pair; foundPort = true; break; }
          }
          const pubM = svcLines[i].match(/^\s*-?\s*published\s*:\s*["']?(\d+)["']?/);
          const tgtM = svcLines[i].match(/^\s*-?\s*target\s*:\s*["']?(\d+)["']?/);
          if (pubM) longPub = Number(pubM[1]);
          if (tgtM) longTgt = Number(tgtM[1]);
        }
        if (!foundPort && longPub && longTgt) { hp = longPub; cp = longTgt; foundPort = true; }
      }
    }

    // Parse environment: block inside api-service
    let tok = '';
    const ei = svcLines.findIndex(l => /^([ \t]*)environment\s*:\s*$/.test(l));
    if (ei !== -1) {
      const eInd = (svcLines[ei].match(/^([ \t]*)/) || ['', ''])[1].length;
      const rxMap = new RegExp(`^\\s+${de}\\s*:\\s*(.+?)\\s*$`);
      const rxList = new RegExp(`^\\s+-\\s*["']?${de}\\s*=\\s*(.+?)["']?\\s*$`);
      for (let i = ei + 1; i < svcLines.length; i++) {
        const ind = (svcLines[i].match(/^([ \t]*)/) || ['', ''])[1].length;
        if (ind <= eInd) break;
        const m1 = svcLines[i].match(rxMap), m2 = svcLines[i].match(rxList);
        const raw = m1 ? m1[1] : m2 ? m2[1] : '';
        const v = raw.replace(/^["']|["']$/g, '').trim();
        if (v) { tok = v; break; }
      }
    }

    const portOk = foundPort && cp === dp && hp >= 1024 && hp <= 65535 && hp !== dp;
    const reasons = [];
    if (!foundPort) reasons.push('no HOST:CONTAINER port found under api-service.ports:');
    else if (hp === dp) reasons.push(`host port ${dp} is busy (try ${df}:${dp})`);
    else if (cp !== dp) reasons.push(`keep container port :${dp} on the right`);
    else if (!portOk) reasons.push(`host port must be 1024-65535 (not ${dp})`);
    if (!tok) reasons.push(`nonempty ${de} missing under api-service.environment:`);
    return { ok: reasons.length === 0, hp, reasons };
  }

  // Real In-Memory Relational SQL Engine (Pure JS: recursive WHERE with parens & LOWER/UPPER, INNER/LEFT/comma JOIN, WITH CTE, subqueries, DISTINCT ON, ROW_NUMBER() OVER, GROUP BY/HAVING, ORDER BY, LIMIT, BEGIN...ROLLBACK, UPDATE)
  function evalWhereClause(row, expr, defaultTbl) {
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
    const parseLit = raw => {
      const v = raw.trim();
      const fnM = v.match(/^(lower|upper|trim)\s*\(\s*(['"])([\s\S]*)\2\s*\)$/i);
      if (fnM) {
        const s = fnM[3];
        return fnM[1].toLowerCase() === 'lower' ? s.toLowerCase() : fnM[1].toLowerCase() === 'upper' ? s.toUpperCase() : s.trim();
      }
      if (/^null$/i.test(v)) return null;
      if (/^true$/i.test(v)) return true;
      if (/^false$/i.test(v)) return false;
      if (/^'.*'$|^".*"$/.test(v)) return v.slice(1, -1);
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
      let m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s+is\s+(not\s+)?null$/i);
      if (m) { const v = getVal(m[1]); return m[2] ? v !== null && v !== undefined : v === null || v === undefined; }
      m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s+(not\s+)?in\s*\(([^)]+)\)$/i);
      if (m) { const v = getVal(m[1]); const set = m[3].split(',').map(parseLit); const has = set.includes(v); return m[2] ? !has : has; }
      m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s+(not\s+)?like\s+('[^']*'|"[^"]*")$/i);
      if (m) {
        const v = String(getVal(m[1]) ?? ''), pat = m[3].slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
        const hit = new RegExp('^' + pat + '$', 'i').test(v);
        return m[2] ? !hit : hit;
      }
      m = s.match(/^((?:(?:lower|upper|trim)\s*\([^)]+\))|[a-z_][a-z0-9_.]*)\s*(=|!=|<>|<=|>=|<|>)\s*(.+)$/i);
      if (!m) throw new Error(`Unsupported WHERE expression: "${s}"`);
      const lhs = getVal(m[1]), op = m[2], rhs = parseLit(m[3]);
      if (lhs === null || lhs === undefined || rhs === null || rhs === undefined) return false;
      if (op === '=') return lhs === rhs;
      if (op === '!=' || op === '<>') return lhs !== rhs;
      if (op === '<') return lhs < rhs;
      if (op === '<=') return lhs <= rhs;
      if (op === '>') return lhs > rhs;
      return lhs >= rhs;
    };
    return evalNode(expr);
  }

  function evalSQL(rawSql, customTables) {
    const db = { ...(customTables || { users: S.sql.users, subscriptions: S.sql.subs, orders: S.sql.orders }) };
    let q = (rawSql || '').replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const tx = /^begin\b[\s\S]*\brollback\s*;?$/i.test(q);
    if (tx) q = q.replace(/^begin\s*;?/i, '').replace(/\brollback\s*;?$/i, '').trim();
    q = q.replace(/;+\s*$/, '').trim();
    if (!q) return { kind: 'err', msg: 'Enter a SELECT or UPDATE query.' };

    // Support Common Table Expressions: WITH <name> AS (SELECT ...) SELECT ...
    const cteM = q.match(/^with\s+([a-z_][a-z0-9_]*)\s+as\s*\(([\s\S]+?)\)\s+(select\b[\s\S]+)$/i);
    if (cteM) {
      const cteName = cteM[1].toLowerCase(), innerRes = evalSQL(cteM[2].trim(), db);
      if (innerRes.kind !== 'select') return { kind: 'err', msg: '✗ CTE inner query error: ' + (innerRes.msg || 'invalid SELECT') };
      db[cteName] = innerRes.rows;
      return evalSQL(cteM[3].trim(), db);
    }

    // Support derived-table subquery: SELECT ... FROM (SELECT ...) [AS] alias ... (balanced parens)
    const subHead = q.match(/^select\s+([\s\S]+?)\s+from\s*\(\s*(select\b[\s\S]*)$/i);
    if (subHead) {
      const openPos = q.indexOf('(', q.search(/\bfrom\s*\(/i));
      let depth = 0, closePos = -1, inQ = '';
      for (let i = openPos; i < q.length; i++) {
        const ch = q[i];
        if (inQ) { if (ch === inQ && q[i - 1] !== '\\') inQ = ''; continue; }
        if (ch === "'" || ch === '"') { inQ = ch; continue; }
        if (ch === '(') depth++;
        else if (ch === ')') { depth--; if (depth === 0) { closePos = i; break; } }
      }
      if (closePos !== -1) {
        const innerSql = q.slice(openPos + 1, closePos).trim();
        const after = q.slice(closePos + 1).trim();
        const alM = after.match(/^(?:as\s+)?([a-z_][a-z0-9_]*)([\s\S]*)$/i);
        if (alM) {
          const innerRes = evalSQL(innerSql, db);
          if (innerRes.kind !== 'select') return { kind: 'err', msg: '✗ Subquery error: ' + (innerRes.msg || 'invalid SELECT') };
          const subName = alM[1].toLowerCase();
          db[subName] = innerRes.rows;
          return evalSQL(`SELECT ${subHead[1]} FROM ${subName} ${alM[2]}`, db);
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

      const mSel = qWork.match(/^select\s+(distinct\s+)?([\s\S]+?)\s+from\s+(?:public\.)?([a-z_]+)(?:\s+(?:as\s+)?([a-z_]+))?(?=\s|,|$)([\s\S]*)$/i);
      if (!mSel) return { kind: 'err', msg: '✗ Syntax: SELECT <cols> FROM <table> [JOIN ...] [WHERE ...] [GROUP BY ...] [ORDER BY ...] [LIMIT n]' };
      const isDistinct = !!mSel[1], projRaw = mSel[2].trim(), baseName = mSel[3].toLowerCase();
      const kw = new Set(['inner', 'left', 'join', 'where', 'group', 'order', 'limit']);
      const baseAlias = (mSel[4] && !kw.has(mSel[4].toLowerCase())) ? mSel[4].toLowerCase() : baseName;
      let rest = (mSel[4] && kw.has(mSel[4].toLowerCase())) ? (' ' + mSel[4] + mSel[5]) : mSel[5];
      if (!db[baseName]) return { kind: 'err', msg: `✗ Unknown table "${baseName}". Available: ${Object.keys(db).join(', ')}.` };

      const prefixRow = (obj, tbl, alias) => {
        const out = {};
        for (const [k, v] of Object.entries(obj)) { out[k] = v; out[tbl + '.' + k] = v; out[alias + '.' + k] = v; }
        return out;
      };
      let rows = db[baseName].map(r => prefixRow(r, baseName, baseAlias));
      const tablesUsed = new Set([baseName]);

      // Support ANSI-89 comma joins: FROM users u, subscriptions s WHERE ...
      const commaRx = /^\s*,\s*(?:public\.)?([a-z_]+)(?:\s+(?:as\s+)?([a-z_]+))?(?=\s|,|$)/i;
      let cm;
      while ((cm = rest.match(commaRx))) {
        const jName = cm[1].toLowerCase();
        const jAlias = (cm[2] && !kw.has(cm[2].toLowerCase())) ? cm[2].toLowerCase() : jName;
        if (!db[jName]) return { kind: 'err', msg: `✗ Unknown table "${jName}".` };
        tablesUsed.add(jName);
        const nextRows = [];
        for (const lr of rows) {
          for (const rrRaw of db[jName]) {
            const rr = prefixRow(rrRaw, jName, jAlias);
            const merged = { ...rr, ...lr };
            for (const [k, v] of Object.entries(rr)) { if (k.includes('.')) merged[k] = v; else if (merged[k] === undefined) merged[k] = v; }
            nextRows.push(merged);
          }
        }
        rows = nextRows;
        rest = rest.slice(cm[0].length);
      }

      // Support chained INNER JOIN / LEFT JOIN (with optional parentheses around ON clause)
      const joinRx = /^\s+(left(?:\s+outer)?|inner)?\s*join\s+(?:public\.)?([a-z_]+)(?:\s+(?:as\s+)?([a-z_]+))?\s+on\s+\(?\s*([a-z_][a-z0-9_.]*)\s*=\s*([a-z_][a-z0-9_.]*)\s*\)?/i;
      let jm;
      while ((jm = rest.match(joinRx))) {
        const joinType = (jm[1] || 'inner').toLowerCase().startsWith('left') ? 'left' : 'inner';
        const jName = jm[2].toLowerCase(), jAlias = (jm[3] || jName).toLowerCase();
        const onL = jm[4].toLowerCase(), onR = jm[5].toLowerCase();
        if (!db[jName]) return { kind: 'err', msg: `✗ Unknown joined table "${jName}".` };
        tablesUsed.add(jName);
        const jKeys = db[jName][0] ? Object.keys(db[jName][0]) : [];
        const nextRows = [];
        for (const lr of rows) {
          let matched = false;
          for (const rrRaw of db[jName]) {
            const rr = prefixRow(rrRaw, jName, jAlias);
            const merged = { ...rr, ...lr };
            for (const [k, v] of Object.entries(rr)) { if (k.includes('.')) merged[k] = v; else if (merged[k] === undefined) merged[k] = v; }
            const lv = merged[onL] !== undefined ? merged[onL] : merged[onL.split('.').pop()];
            const rv = merged[onR] !== undefined ? merged[onR] : merged[onR.split('.').pop()];
            if (lv !== undefined && lv !== null && lv === rv) { nextRows.push(merged); matched = true; }
          }
          if (!matched && joinType === 'left') {
            const nulls = {};
            jKeys.forEach(k => { nulls[jName + '.' + k] = null; nulls[jAlias + '.' + k] = null; if (lr[k] === undefined) nulls[k] = null; });
            nextRows.push({ ...lr, ...nulls });
          }
        }
        rows = nextRows;
        rest = rest.slice(jm[0].length);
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

      // GROUP BY + optional HAVING
      if (groupM) {
        const gKey = groupM[1].toLowerCase(), groups = new Map();
        rows.forEach(r => {
          const val = getCol(r, gKey);
          const mk = String(val);
          if (!groups.has(mk)) groups.set(mk, { val, list: [] });
          groups.get(mk).list.push(r);
        });
        const gColOut = gKey.split('.').pop();
        let outRows = [];
        for (const { val, list } of groups.values()) {
          const obj = {};
          obj[gColOut] = val;
          if (/count\s*\(/i.test(projRaw) || havingM) obj.count = list.length;
          outRows.push(obj);
        }
        if (havingM) {
          const hExpr = havingM[1].trim().replace(/count\s*\(\s*\*?\s*\)/gi, 'count');
          try { outRows = outRows.filter(r => evalWhereClause(r, hExpr, '')); }
          catch (e) { return { kind: 'err', msg: '✗ HAVING error: ' + e.message }; }
        }
        const cols = Object.keys(outRows[0] || { [gColOut]: null, count: 0 });
        if (orderM) applyOrder(outRows, orderM[1].trim());
        const finalRows = limitM ? outRows.slice(0, Number(limitM[1])) : outRows;
        return { kind: 'select', rows: finalRows, cols, verifiedMaya: false };
      }

      if (/^count\s*\(\s*\*\s*\)(?:\s+(?:as\s+)?[a-z_]+)?$/i.test(projRaw)) {
        const alias = (projRaw.match(/(?:\bas\s+|\)\s+)([a-z_]+)$/i) || ['', 'count'])[1];
        return { kind: 'select', rows: [{ [alias]: rows.length }], cols: [alias], verifiedMaya: false };
      }

      // Window function support: ROW_NUMBER() OVER ([PARTITION BY p] ORDER BY o [ASC|DESC]) [AS] alias
      let winAlias = '';
      const winRx = /row_number\s*\(\s*\)\s+over\s*\(\s*(?:partition\s+by\s+([a-z_][a-z0-9_.]*)\s+)?order\s+by\s+([a-z_][a-z0-9_.]*)(?:\s+(asc|desc))?\s*\)(?:\s+(?:as\s+)?([a-z_][a-z0-9_]*))?/i;
      const winM = projRaw.match(winRx);
      if (winM) {
        const pCol = (winM[1] || '').toLowerCase(), oCol = winM[2].toLowerCase(), desc = (winM[3] || '').toLowerCase() === 'desc';
        winAlias = (winM[4] || 'rn').toLowerCase();
        const buckets = new Map();
        rows.forEach(r => {
          const pk = pCol ? String(getCol(r, pCol)) : '__all__';
          if (!buckets.has(pk)) buckets.set(pk, []);
          buckets.get(pk).push(r);
        });
        for (const list of buckets.values()) {
          list.sort((a, b) => { const av = getCol(a, oCol), bv = getCol(b, oCol); return (av > bv ? 1 : av < bv ? -1 : 0) * (desc ? -1 : 1); });
          list.forEach((r, idx) => { r[winAlias] = idx + 1; });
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
          if (s === '*' || /^[a-z_]+\.\*$/i.test(s)) {
            baseSampleCols.forEach(c => specs.push({ expr: c, label: c }));
          } else {
            const pm = s.match(/^(.+?)(?:\s+as\s+([a-z_][a-z0-9_]*))?$/i);
            const expr = pm[1].trim(), label = (pm[2] || expr.split('.').pop()).toLowerCase();
            specs.push({ expr, label });
          }
        });
        cols = specs.map(x => x.label);
        outRows = rows.map(r => Object.fromEntries(specs.map(x => [x.label, getCol(r, x.expr)])));
      }
      if (isDistinct) {
        const seen = new Set();
        outRows = outRows.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; });
      }
      const verifiedMaya = tablesUsed.has('users') && tablesUsed.has('subscriptions') && rows.length === 1 && getCol(rows[0], 'users.id') === V.user.id && getCol(rows[0], 'users.email') === V.user.email;
      return { kind: 'select', rows: outRows, cols, verifiedMaya };
    }

    if (/^update\b/i.test(q)) {
      const qNoRet = q.replace(/\s+returning\s+[\s\S]+$/i, '').trim();
      const mUpd = qNoRet.match(/^update\s+(?:public\.)?([a-z_]+)(?:\s+(?:as\s+)?([a-z_]+))?\s+set\s+([\s\S]+)$/i);
      if (!mUpd || mUpd[1].toLowerCase() !== 'users') return { kind: 'err', msg: '✗ Only UPDATE users SET ... is supported in this sandbox.' };
      const uAlias = (mUpd[2] || 'users').toLowerCase();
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
      if (!customTables && !S.sql.foundMaya) return { kind: 'err', msg: `✗ Run a filtered SELECT JOIN for ${V.user.email} first.` };
      if (!/^locked\s*=\s*false$/i.test(sp)) return { kind: 'err', msg: '✗ SET should only change locked = false.' };
      if (!new RegExp(`\\b(?:(?:users|${uAlias})\\.)?id\\s*=\\s*${V.user.id}\\b`, 'i').test(wp)) {
        return { kind: 'err', msg: `✗ Unsafe WHERE predicate — scope directly to the verified primary key: WHERE id = ${V.user.id} (never rely on WHERE locked = true).` };
      }
      let matchedUsers;
      try { matchedUsers = db.users.filter(u => evalWhereClause(mkRow(u), wp, 'users')); }
      catch (e) { return { kind: 'err', msg: '✗ ' + e.message }; }
      if (!customTables && (matchedUsers.length !== 1 || matchedUsers[0].id !== V.user.id)) return { kind: 'err', msg: `✗ WHERE matched ${matchedUsers.length} row(s) — scope to ${V.user.name}'s verified ID: WHERE id = ${V.user.id}` };
      return { kind: 'update_ok', matchedUsers, msg: `✓ UPDATE ${matchedUsers.length} · Scoped cleanly by primary key; all other rows intact.` };
    }
    return { kind: 'err', msg: '✗ Supports SELECT (JOIN/LEFT JOIN/WITH CTE/ROW_NUMBER/GROUP BY/HAVING/WHERE/ORDER BY/LIMIT), BEGIN...ROLLBACK, and UPDATE users.' };
  }

  // Real Behavioral Python Sandbox for add_item (supports type hints, early return, local copy, [*items, item] & faithful Python semantics)
  function runPythonAddItem(src) {
    if (/<<<<<<<|=======|>>>>>>>/.test(src)) return { err: 'SyntaxError: unresolved Git conflict markers (<<<<<<< / ======= / >>>>>>>)' };
    const lines = src.replace(/\r/g, '').split('\n').map(l => l.replace(/#.*$/, '')).filter(l => l.trim());
    const defLine = lines.find(l => /^\s*def\s+add_item\s*\(/.test(l));
    if (!defLine) return { err: 'NameError: function def add_item(item, items=...) not found' };
    const sigM = defLine.match(/def\s+add_item\s*\(\s*item(?:\s*:[^,=)]+)?\s*,\s*items(?:\s*:[^=)]+)?\s*=\s*(None|\[\s*\])\s*\)\s*(?:->\s*[^:]+)?\s*:/);
    if (!sigM) return { err: 'SyntaxError: expected signature def add_item(item, items=None):' };
    const hasMutableDef = sigM[1] !== 'None';
    const defIdx = lines.indexOf(defLine);
    const bodyLines = lines.slice(defIdx + 1);
    if (!bodyLines.length) return { err: 'IndentationError: empty function body' };

    const jsStmts = [];
    const trStmt = st => {
      const s = st.trim();
      if (/^items\s*=\s*\[\s*\]$/.test(s)) return 'items = [];';
      if (/^return\s+\[\s*item\s*\]$/.test(s)) return 'return [item];';
      if (/^return\s+items$/.test(s)) return 'return items;';
      if (/^return\s+list\s*\(\s*items\s*\)$/.test(s)) return 'return items.slice();';
      if (/^return\s+(?:items\s*\+\s*\[\s*item\s*\]|\[\s*\*items\s*,\s*item\s*\])$/.test(s)) return 'return items.concat([item]);';
      if (/^([a-z_][a-z0-9_]*)\s*=\s*(?:list\s*\(\s*items\s*\)|items\.copy\s*\(\s*\))$/.test(s)) {
        const v = s.match(/^([a-z_][a-z0-9_]*)/)[1];
        return `let ${v} = items.slice();`;
      }
      if (/^([a-z_][a-z0-9_]*)\s*=\s*(?:\[\s*\]\s+if\s+items\s+is\s+None\s+else\s+list\s*\(\s*items\s*\)|list\s*\(\s*items\s*\)\s+if\s+items\s+is\s+not\s+None\s+else\s+\[\s*\])$/.test(s)) {
        const v = s.match(/^([a-z_][a-z0-9_]*)/)[1];
        return `${v === 'items' ? '' : 'let '}${v} = (items === null || items === undefined) ? [] : items.slice();`;
      }
      if (/^([a-z_][a-z0-9_]*)\.append\s*\(\s*item\s*\)$/.test(s)) {
        const v = s.match(/^([a-z_][a-z0-9_]*)/)[1];
        return `${v}.push(item);`;
      }
      if (/^return\s+([a-z_][a-z0-9_]*)$/.test(s)) {
        const v = s.match(/^return\s+([a-z_][a-z0-9_]*)$/)[1];
        return `return ${v};`;
      }
      return null;
    };

    for (let i = 0; i < bodyLines.length; i++) {
      const t = bodyLines[i].trim();
      const ifInline = t.match(/^if\s+(items\s+is\s+None|items\s*==\s*None|not\s+items)\s*:\s*(.+)$/);
      if (ifInline) {
        const cond = ifInline[1].startsWith('not') ? '(!items || items.length === 0)' : '(items === null || items === undefined)';
        const inner = trStmt(ifInline[2]);
        if (!inner) return { err: `Unsupported statement inside if block: "${ifInline[2]}"` };
        jsStmts.push(`if (${cond}) { ${inner} }`);
        continue;
      }
      const ifBlk = t.match(/^if\s+(items\s+is\s+None|items\s*==\s*None|not\s+items)\s*:$/);
      if (ifBlk) {
        const cond = ifBlk[1].startsWith('not') ? '(!items || items.length === 0)' : '(items === null || items === undefined)';
        const nxt = (bodyLines[i + 1] || '').trim();
        const inner = trStmt(nxt);
        if (!inner) return { err: `Unsupported statement inside if block: "${nxt}"` };
        jsStmts.push(`if (${cond}) { ${inner} }`);
        i++;
        continue;
      }
      if (/^items\s*=\s*items\s+or\s+\[\s*\]$/.test(t)) {
        jsStmts.push('items = (!items || items.length === 0) ? [] : items;');
      } else if (/^items\s*=\s*(?:\[\s*\]\s+if\s+items\s+is\s+None\s+else\s+items|items\s+if\s+items\s+is\s+not\s+None\s+else\s+\[\s*\])$/.test(t)) {
        jsStmts.push('items = (items === null || items === undefined) ? [] : items;');
      } else if (/^items\s*=\s*(?:items\s*\+\s*\[\s*item\s*\]|\[\s*\*items\s*,\s*item\s*\])$/.test(t)) {
        jsStmts.push('items = items.concat([item]);');
      } else {
        const tr = trStmt(t);
        if (tr) jsStmts.push(tr);
        else return { err: `Unsupported Python line in sandbox: "${t}"` };
      }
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

  function evalPython(src, testSrc) {
    const cleanTest = (testSrc || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const assertLines = cleanTest.split('\n').map(l => l.trim()).filter(l => /^assert\s+/.test(l));
    const parsedAsserts = [];
    for (const ln of assertLines) {
      const m = ln.match(/^assert\s+add_item\s*\(\s*["']([^"']+)["'](?:\s*,\s*(\[[^\]]*\]))?\s*\)\s*==\s*(.+)$/);
      if (m) {
        try {
          const argList = m[2] ? JSON.parse(m[2].replace(/'/g, '"')) : undefined;
          const expected = JSON.parse(m[3].trim().replace(/'/g, '"').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null'));
          parsedAsserts.push({ item: m[1], argList, expected, raw: ln });
        } catch (_) {
          parsedAsserts.push({ invalid: true, raw: ln });
        }
      } else if (/add_item\s*\(/.test(ln)) {
        parsedAsserts.push({ invalid: true, raw: ln });
      }
    }
    const validCalls = parsedAsserts.filter(a => !a.invalid && a.argList === undefined);
    const has2 = validCalls.length >= 2 && parsedAsserts.every(a => !a.invalid);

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

    // Execute every user-written assertion in tests/test_cart.py against a live runner
    let userSuiteOk = has2, userSuiteErr = '';
    if (parsedAsserts.some(a => a.invalid)) {
      userSuiteOk = false;
      userSuiteErr = `Invalid test assertion: ${parsedAsserts.find(a => a.invalid).raw}`;
    } else if (has2) {
      const fn = run.makeFreshRunner();
      for (const a of parsedAsserts) {
        const got = fn(a.item, a.argList ? a.argList.slice() : undefined);
        if (JSON.stringify(got) !== JSON.stringify(a.expected)) {
          userSuiteOk = false;
          userSuiteErr = `AssertionError in tests/test_cart.py: ${a.raw} (got ${JSON.stringify(got)})`;
          break;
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

  // Real Behavioral Python Sandbox for get_order (tests 401, 404, cross-user 403, self-order 200, and owner 200)
  function evalAuthz(src) {
    const c = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    if (!/def\s+get_order\s*\(/.test(c)) return { ok: false, reason: 'def get_order(...) missing' };
    const TOKENS = { ['Bearer ' + V.user.token]: { id: V.user.id, email: V.user.email }, ['Bearer ' + V.owner.token]: { id: V.owner.id, email: V.owner.email } };
    const ORDERS = { [V.authz.orderId]: { id: V.authz.orderId, user_id: V.owner.id, item: 'Pro Keyboard', total: 149 }, [V.authz.ownOrderId]: { id: V.authz.ownOrderId, user_id: V.user.id, item: 'USB-C Dock', total: 89 } };
    const rawLines = c.split('\n').filter(l => l.trim() && !/^\s*(?:from|import|def)\b/.test(l));
    const pyExpr = ex => ex
      .replace(/\buser\.get\s*\(\s*["']id["']\s*\)/g, '(user && user.id)')
      .replace(/\border\.get\s*\(\s*["']user_id["']\s*\)/g, '(order && order.user_id)')
      .replace(/\buser\s*\[\s*["']id["']\s*\]/g, 'user.id')
      .replace(/\border\s*\[\s*["']user_id["']\s*\]/g, 'order.user_id')
      .replace(/\bnot\s+/g, '!')
      .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||')
      .replace(/\bNone\b/g, 'null').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false');
    const js = ['const get_current_user = h => TOKENS[(h && h.Authorization) || ""] || null;', 'const find_order = id => ORDERS[id] || null;'];
    const parseRet = r => {
      const m = r.trim().match(/^return\s+(\d{3})\s*,\s*(.+)$/);
      return m ? `return [${m[1]}, ${pyExpr(m[2])}];` : null;
    };
    const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].length;

    for (let i = 0; i < rawLines.length; i++) {
      const t = rawLines[i].trim(), ind = getInd(rawLines[i]);
      if (/^(?:print|logger\.\w+|logging\.\w+)\s*\(/.test(t)) continue;
      if (/^user\s*=\s*get_current_user/.test(t)) js.push('const user = get_current_user(headers);');
      else if (/^order\s*=\s*find_order/.test(t)) js.push('const order = find_order(order_id);');
      else if (/^([a-z_][a-z0-9_]*)\s*=\s*(.+)$/.test(t) && !/^if\b/.test(t)) {
        const am = t.match(/^([a-z_][a-z0-9_]*)\s*=\s*(.+)$/);
        js.push(`const ${am[1]} = ${pyExpr(am[2])};`);
      } else if (/^if\s+(.+?)\s*:\s*(return\s+.+)$/.test(t)) {
        const m = t.match(/^if\s+(.+?)\s*:\s*(return\s+.+)$/);
        const ret = parseRet(m[2]); if (ret) js.push(`if (${pyExpr(m[1])}) { ${ret} }`);
      } else if (/^if\s+(.+?)\s*:$/.test(t)) {
        const m = t.match(/^if\s+(.+?)\s*:$/);
        let j = i + 1, ret = null;
        while (j < rawLines.length && getInd(rawLines[j]) > ind) {
          const inner = rawLines[j].trim();
          const r = parseRet(inner);
          if (r) ret = r;
          j++;
        }
        if (ret) js.push(`if (${pyExpr(m[1])}) { ${ret} }`);
        i = j - 1;
      } else if (/^return\s+/.test(t)) {
        const ret = parseRet(t); if (ret) js.push(ret);
      }
    }
    try {
      const fn = new Function('headers', 'order_id', 'TOKENS', 'ORDERS', js.join('\n'));
      const [sNone] = fn({}, V.authz.orderId, TOKENS, ORDERS) || [];
      const [s404] = fn({ Authorization: 'Bearer ' + V.user.token }, 999, TOKENS, ORDERS) || [];
      const [sMayaOther] = fn({ Authorization: 'Bearer ' + V.user.token }, V.authz.orderId, TOKENS, ORDERS) || [];
      const [sMayaOwn, bMayaOwn] = fn({ Authorization: 'Bearer ' + V.user.token }, V.authz.ownOrderId, TOKENS, ORDERS) || [];
      const [sLeo, bLeo] = fn({ Authorization: 'Bearer ' + V.owner.token }, V.authz.orderId, TOKENS, ORDERS) || [];
      const ok = sNone === 401 && s404 === 404 && sMayaOther === 403 && sMayaOwn === 200 && bMayaOwn?.id === V.authz.ownOrderId && sLeo === 200 && bLeo?.id === V.authz.orderId;
      return { ok, sNone, s404, sMaya: sMayaOther, sMayaOwn, sLeo };
    } catch (_) {
      return { ok: false };
    }
  }

  // Structural & Behavioral Evaluators for Week 2 & Hiring Bar (#109–#113)
  function evalCorsWeb(corsSrc, webSrc) {
    const cleanCors = (corsSrc || '').replace(/#[^\n]*/g, '');
    const allowM = cleanCors.match(/ALLOWED_ORIGINS\s*=\s*\[([\s\S]*?)\]/);
    const corsOk = !!allowM && /["']http:\/\/shop\.orderflow\.local:3000["']/.test(allowM[1]);

    const cleanWeb = (webSrc || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
    let url = '';
    const directM = cleanWeb.match(/fetch\s*\(\s*["'`]([^"'`]+)["'`]/);
    if (directM) {
      url = directM[1].trim();
    } else {
      const varCallM = cleanWeb.match(/fetch\s*\(\s*([a-zA-Z_$][\w$]*)/);
      if (varCallM) {
        const defM = cleanWeb.match(new RegExp(`(?:const|let|var)\\s+${varCallM[1]}\\s*=\\s*["'\`]([^"'\`]+)["'\`]`));
        if (defM) url = defM[1].trim();
      }
    }
    const portRx = new RegExp(`^(?:https?:\\/\\/localhost:(?:${V.docker.freePort}|8081))?(?:\\/api\\/v1)?\\/orders\\/?$`);
    const pathOk = portRx.test(url);
    return { corsOk, pathOk, url, ok: corsOk && pathOk };
  }

  function evalSecretsAndPkg(giSrc, reqSrc) {
    const giLines = (giSrc || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const envIgnored = giLines.some(l => /^\/?\.env\*?$|^\*\.env$/.test(l));
    const reqLines = (reqSrc || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const hasTypo = reqLines.some(l => /^reqeusts\b/i.test(l));
    const hasRequests = reqLines.some(l => /^requests(?:\[[^\]]+\])?\s*(?:==|>=|<=|~=|!=|$)/i.test(l));
    const hasFlask = reqLines.some(l => /^flask(?:\[[^\]]+\])?\s*(?:==|>=|<=|~=|!=|$)/i.test(l));
    const hasPytest = reqLines.some(l => /^pytest(?:\[[^\]]+\])?\s*(?:==|>=|<=|~=|!=|$)/i.test(l));
    return { envIgnored, hasTypo, hasRequests, pkgOk: !hasTypo && hasRequests && hasFlask && hasPytest, ok: envIgnored && !hasTypo && hasRequests && hasFlask && hasPytest };
  }

  function evalCIYaml(src) {
    const clean = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    const lines = clean.split('\n');
    const de = V.docker.env;
    const hasSteps = /^\s*steps\s*:\s*$/m.test(clean);
    let hasCheckout = false, hasPy = false, instLine = -1, pytestLine = -1, hasToken = false;
    let inEnv = false, envIndent = -1, inStepUses = '';
    const tokRx = new RegExp(`^\\s+${de}\\s*:\\s*\\S+`);

    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l.trim()) continue;
      const ind = (l.match(/^([ \t]*)/) || ['', ''])[1].length;
      if (inEnv && ind <= envIndent) inEnv = false;
      if (/^\s*-\s+/.test(l)) inStepUses = '';
      const usesM = l.match(/^\s*(?:-\s+)?uses\s*:\s*(\S+)/);
      if (usesM) {
        inStepUses = usesM[1];
        if (/actions\/checkout/i.test(usesM[1])) hasCheckout = true;
        if (/setup-python/i.test(usesM[1])) hasPy = true;
      }
      const runM = l.match(/^\s*(?:-\s+)?run\s*:\s*(.+)$/);
      if (runM) {
        const cmd = runM[1];
        if (/pip\s+install\b.*(?:-r\s+(?:\.\/)?requirements\.txt|\bpytest\b)/i.test(cmd) && instLine === -1) instLine = i;
        if (/\bpytest\b/i.test(cmd) && !/pip\s+install/i.test(cmd)) pytestLine = i;
      }
      if (/^\s*(?:-\s+)?env\s*:\s*$/.test(l) && !/actions\/checkout/i.test(inStepUses)) {
        inEnv = true;
        envIndent = ind;
      } else if (inEnv && tokRx.test(l)) {
        hasToken = true;
      }
    }
    const hasInstallBeforeTest = hasSteps && instLine !== -1 && pytestLine !== -1 && instLine < pytestLine;
    return { hasCheckout, hasPy, hasInstallBeforeTest, hasToken, ok: hasSteps && hasCheckout && hasPy && hasInstallBeforeTest && hasToken };
  }

  function evalSqli(src) {
    const c = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    // Reject ANY f-string, concatenation, .format(), or % interpolation in SQL construction
    const unsafe = /\bf["']|\+\s*[a-zA-Z_]|["']\s*%\s*[a-zA-Z_(]|\.format\s*\(/.test(c);
    if (unsafe) return { ok: false, unsafe: true, hasParam: false };

    // Resolve SQL string either inline in cursor.execute(...) or assigned to a variable like query = "..."
    let sqlStr = '', hasArgs = false;
    const inlineM = c.match(/cursor\.execute\s*\(\s*["']([\s\S]*?)["']\s*,\s*(\([\s\S]*?\)|\[[\s\S]*?\]|\{[\s\S]*?\})\s*\)/);
    if (inlineM) {
      sqlStr = inlineM[1];
      hasArgs = /\bemail\b/.test(inlineM[2]);
    } else {
      const varCallM = c.match(/cursor\.execute\s*\(\s*([a-zA-Z_]\w*)\s*,\s*(\([\s\S]*?\)|\[[\s\S]*?\]|\{[\s\S]*?\})\s*\)/);
      if (varCallM) {
        const vName = varCallM[1];
        const defM = c.match(new RegExp(`\\b${vName}\\s*=\\s*["']([\\s\\S]*?)["']`));
        if (defM) sqlStr = defM[1];
        hasArgs = /\bemail\b/.test(varCallM[2]);
      }
    }
    const validSelect = /^\s*select\b[\s\S]*\bfrom\s+users\b[\s\S]*\bwhere\s+email\s*=\s*(?:%s|\?|\$1|%\(email\)s|:email)\s*;?\s*$/i.test(sqlStr);
    return { ok: !unsafe && hasArgs && validSelect, unsafe, hasParam: hasArgs && validSelect };
  }

  // Real 4-Call Behavioral Python Sandbox for charge_order (#113 Idempotency)
  function evalIdempotency(src) {
    const c = (src || '').replace(/\r/g, '').replace(/#[^\n]*/g, '');
    if (!/def\s+charge_order\s*\(/.test(c)) return { ok: false, checksCache: false, storesCache: false };
    const lines = c.split('\n');
    const defIdx = lines.findIndex(l => /^\s*def\s+charge_order\s*\(/.test(l));
    if (defIdx === -1) return { ok: false, checksCache: false, storesCache: false };
    const body = lines.slice(defIdx + 1).filter(l => l.trim());
    const getInd = l => (l.match(/^([ \t]*)/) || ['', ''])[1].length;
    const js = [
      'let __charges = 0;',
      'const __makeReceipt = (k, amt) => { __charges++; return { ok: true, charge_id: "chg-" + k.slice(0, 6) + "-" + __charges, amount_cents: amt }; };'
    ];
    const trExpr = ex => {
      let s = ex.trim();
      if (/\{\s*["']ok["']\s*:\s*True/.test(s)) return `__makeReceipt(key, (body && body.amount_cents) || ${V.pay.amount})`;
      return s
        .replace(/headers\.get\s*\(\s*["']Idempotency-Key["']\s*,\s*["']["']\s*\)\.strip\s*\(\s*\)/g, 'String((headers && headers["Idempotency-Key"]) || "").trim()')
        .replace(/PROCESSED_KEYS\.get\s*\(\s*([a-zA-Z_]\w*)\s*\)/g, 'PROCESSED_KEYS[$1]')
        .replace(/PROCESSED_KEYS\.setdefault\s*\(\s*([a-zA-Z_]\w*)\s*,\s*([^)]+)\)/g, '(Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1) ? PROCESSED_KEYS[$1] : (PROCESSED_KEYS[$1] = $2))')
        .replace(/body\.get\s*\(\s*["']amount_cents["']\s*,\s*(\d+)\s*\)/g, '((body && body.amount_cents) || $1)')
        .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
        .replace(/\bnot\s+/g, '!');
    };
    const trRet = r => {
      const m = r.trim().match(/^return\s+(\d{3})\s*,\s*(.+)$/);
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
      const ifIn = t.match(/^if\s+(.+?)\s*:\s*(.+)$/);
      if (ifIn) {
        const cond = ifIn[1].replace(/([a-zA-Z_]\w*)\s+not\s+in\s+PROCESSED_KEYS/, '!Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1)')
          .replace(/([a-zA-Z_]\w*)\s+in\s+PROCESSED_KEYS/, 'Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1)');
        const inner = trStmt(ifIn[2]);
        if (inner) js.push(`if (${trExpr(cond)}) { ${inner} }`);
        continue;
      }
      const ifBlk = t.match(/^if\s+(.+?)\s*:$/);
      if (ifBlk) {
        const cond = ifBlk[1].replace(/([a-zA-Z_]\w*)\s+not\s+in\s+PROCESSED_KEYS/, '!Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1)')
          .replace(/([a-zA-Z_]\w*)\s+in\s+PROCESSED_KEYS/, 'Object.prototype.hasOwnProperty.call(PROCESSED_KEYS, $1)');
        const blk = [];
        let j = i + 1;
        while (j < body.length && getInd(body[j]) > ind) {
          const ts = trStmt(body[j].trim()); if (ts) blk.push(ts);
          j++;
        }
        js.push(`if (${trExpr(cond)}) { ${blk.join(' ')} }`);
        i = j - 1;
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
          ${js.slice(2).join('\n')}
        }
        return { charge_order, charges: () => __charges };
      `);
      const cache = {};
      const env = runner(cache);
      const [s0] = env.charge_order({}, {}) || [];
      const [s1, r1] = env.charge_order({ 'Idempotency-Key': 'k-1' }, { amount_cents: V.pay.amount }) || [];
      const c1 = env.charges();
      const [s2, r2] = env.charge_order({ 'Idempotency-Key': 'k-1' }, { amount_cents: V.pay.amount }) || [];
      const c2 = env.charges();
      const [s3, r3] = env.charge_order({ 'Idempotency-Key': 'k-2' }, { amount_cents: V.pay.amount }) || [];
      const c3 = env.charges();
      const ok = s0 === 400 && s1 === 200 && s2 === 200 && s3 === 200 && !!r1?.charge_id && r1.charge_id === r2?.charge_id && r3?.charge_id !== r1.charge_id && Object.keys(cache).length === 2;
      return { ok, checksCache: !!r1?.charge_id && r1.charge_id === r2?.charge_id, storesCache: Object.keys(cache).length >= 2 };
    } catch (_) {
      return { ok: false, checksCache: false, storesCache: false };
    }
  }

  function diffLines(aTxt, bTxt) {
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

  function rubricOf(t) {
    const s = (t || '').toLowerCase();
    const uidRx = new RegExp(`\\b(401|403|422|429|500|200|log|trace|error|exit|port|status|nslookup|tcp|select|id\\s*=?\\s*${V.user.id}|conflict|leak|fail|p1|${V.git.sha})\\b`);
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
