/* ============================================================================
   CampusVLab — Lab 2: Real In-Browser Relational SQL Engine (Zero Dependencies)
   Supports: SELECT, WHERE, AND/OR, LIKE, IN, BETWEEN, JOIN (INNER/LEFT),
             GROUP BY, HAVING, COUNT/SUM/AVG/MIN/MAX, DISTINCT, ORDER BY, LIMIT,
             CREATE TABLE, INSERT INTO, UPDATE, DELETE, DROP TABLE, SHOW TABLES
   ============================================================================ */
(function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  function createSeedDB() {
    return {
      faculty: {
        columns: [
          { name: 'id', type: 'INT PK' },
          { name: 'name', type: 'TEXT' },
          { name: 'dept', type: 'TEXT' },
          { name: 'role', type: 'TEXT' }
        ],
        rows: [
          { id: 1, name: 'Dr. Meera Nair', dept: 'CSE', role: 'Professor' },
          { id: 2, name: 'Prof. Arjun Rao', dept: 'CSE', role: 'Assoc. Prof' },
          { id: 3, name: 'Dr. Kavita Iyer', dept: 'ECE', role: 'Professor' },
          { id: 4, name: 'Prof. Sanjay Verma', dept: 'IT', role: 'Asst. Prof' }
        ]
      },
      students: {
        columns: [
          { name: 'id', type: 'INT PK' },
          { name: 'name', type: 'TEXT' },
          { name: 'dept', type: 'TEXT' },
          { name: 'sem', type: 'INT' },
          { name: 'cgpa', type: 'FLOAT' },
          { name: 'city', type: 'TEXT' }
        ],
        rows: [
          { id: 101, name: 'Aarav Sharma', dept: 'CSE', sem: 5, cgpa: 8.9, city: 'Bengaluru' },
          { id: 102, name: 'Ananya Krishnan', dept: 'CSE', sem: 5, cgpa: 9.4, city: 'Chennai' },
          { id: 103, name: 'Rohan Deshmukh', dept: 'ECE', sem: 5, cgpa: 8.2, city: 'Pune' },
          { id: 104, name: 'Priya Venkatesh', dept: 'CSE', sem: 3, cgpa: 8.6, city: 'Hyderabad' },
          { id: 105, name: 'Karthik Reddy', dept: 'IT', sem: 5, cgpa: 7.8, city: 'Hyderabad' },
          { id: 106, name: 'Sneha Patel', dept: 'CSE', sem: 5, cgpa: 9.1, city: 'Ahmedabad' },
          { id: 107, name: 'Vikram Menon', dept: 'ECE', sem: 3, cgpa: 7.5, city: 'Kochi' },
          { id: 108, name: 'Divya Joshi', dept: 'IT', sem: 5, cgpa: 8.7, city: 'Mumbai' }
        ]
      },
      courses: {
        columns: [
          { name: 'id', type: 'TEXT PK' },
          { name: 'title', type: 'TEXT' },
          { name: 'dept', type: 'TEXT' },
          { name: 'credits', type: 'INT' },
          { name: 'faculty_id', type: 'INT FK' }
        ],
        rows: [
          { id: 'CS301', title: 'Data Structures', dept: 'CSE', credits: 4, faculty_id: 1 },
          { id: 'CS402', title: 'Database Systems', dept: 'CSE', credits: 4, faculty_id: 1 },
          { id: 'CS405', title: 'Operating Systems', dept: 'CSE', credits: 3, faculty_id: 2 },
          { id: 'CS501', title: 'Computer Networks', dept: 'CSE', credits: 4, faculty_id: 2 },
          { id: 'EC301', title: 'Digital Signals', dept: 'ECE', credits: 3, faculty_id: 3 }
        ]
      },
      enrollments: {
        columns: [
          { name: 'id', type: 'INT PK' },
          { name: 'student_id', type: 'INT FK' },
          { name: 'course_id', type: 'TEXT FK' },
          { name: 'grade', type: 'TEXT' },
          { name: 'score', type: 'INT' }
        ],
        rows: [
          { id: 1, student_id: 101, course_id: 'CS402', grade: 'A', score: 88 },
          { id: 2, student_id: 101, course_id: 'CS405', grade: 'A+', score: 92 },
          { id: 3, student_id: 102, course_id: 'CS402', grade: 'O', score: 96 },
          { id: 4, student_id: 102, course_id: 'CS501', grade: 'O', score: 95 },
          { id: 5, student_id: 103, course_id: 'EC301', grade: 'A', score: 84 },
          { id: 6, student_id: 104, course_id: 'CS301', grade: 'A+', score: 90 },
          { id: 7, student_id: 105, course_id: 'CS402', grade: 'B+', score: 78 },
          { id: 8, student_id: 106, course_id: 'CS402', grade: 'O', score: 94 },
          { id: 9, student_id: 108, course_id: 'CS501', grade: 'A', score: 86 }
        ]
      }
    };
  }

  /* ---------- SQL Mini-Engine Helpers ---------- */
  function parseLiteral(tok) {
    const t = tok.trim();
    if (/^NULL$/i.test(t)) return null;
    if (/^TRUE$/i.test(t)) return true;
    if (/^FALSE$/i.test(t)) return false;
    if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
      return t.slice(1, -1);
    }
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    return undefined;
  }

  function resolveField(row, expr) {
    const key = expr.trim();
    if (key in row) return row[key];
    const lower = key.toLowerCase();
    for (const k of Object.keys(row)) {
      if (k.toLowerCase() === lower) return row[k];
    }
    if (!key.includes('.')) {
      for (const k of Object.keys(row)) {
        if (k.includes('.') && k.split('.')[1].toLowerCase() === lower) return row[k];
      }
    }
    return undefined;
  }

  function splitTopLevel(str, delimChar) {
    const parts = [];
    let cur = '';
    let depth = 0;
    let quote = null;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (quote) {
        cur += ch;
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
      if (ch === '(') { depth++; cur += ch; continue; }
      if (ch === ')') { depth--; cur += ch; continue; }
      if (ch === delimChar && depth === 0) {
        parts.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts;
  }

  function evalCond(row, condStr) {
    const s = condStr.trim();
    if (!s) return true;

    // Split on top-level OR
    const orParts = splitByKeyword(s, 'OR');
    if (orParts.length > 1) return orParts.some(p => evalCond(row, p));

    // Split on top-level AND
    const andParts = splitByKeyword(s, 'AND');
    if (andParts.length > 1) return andParts.every(p => evalCond(row, p));

    // Strip wrapping parens
    if (s.startsWith('(') && s.endsWith(')')) return evalCond(row, s.slice(1, -1));

    // IS NULL / IS NOT NULL
    let m = s.match(/^(.+?)\s+IS\s+(NOT\s+)?NULL$/i);
    if (m) {
      const val = resolveField(row, m[1]);
      return m[2] ? val !== null && val !== undefined : val === null || val === undefined;
    }

    // BETWEEN
    m = s.match(/^(.+?)\s+BETWEEN\s+(.+?)\s+AND\s+(.+)$/i);
    if (m) {
      const v = resolveField(row, m[1]);
      const lo = parseLiteral(m[2]);
      const hi = parseLiteral(m[3]);
      return v >= lo && v <= hi;
    }

    // IN (...)
    m = s.match(/^(.+?)\s+(NOT\s+)?IN\s*\((.+)\)$/i);
    if (m) {
      const v = resolveField(row, m[1]);
      const list = splitTopLevel(m[3], ',').map(x => parseLiteral(x));
      const hit = list.includes(v);
      return m[2] ? !hit : hit;
    }

    // LIKE
    m = s.match(/^(.+?)\s+(NOT\s+)?LIKE\s+(.+)$/i);
    if (m) {
      const v = String(resolveField(row, m[1]) ?? '');
      const pat = String(parseLiteral(m[3]) ?? '');
      const regex = new RegExp('^' + pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i');
      const hit = regex.test(v);
      return m[2] ? !hit : hit;
    }

    // Comparison operators
    m = s.match(/^(.+?)\s*(=|!=|<>|<=|>=|<|>)\s*(.+)$/);
    if (m) {
      const left = evalExprOrField(row, m[1]);
      const op = m[2];
      const right = evalExprOrField(row, m[3]);
      if (op === '=') return left == right;
      if (op === '!=' || op === '<>') return left != right;
      if (op === '<') return left < right;
      if (op === '<=') return left <= right;
      if (op === '>') return left > right;
      if (op === '>=') return left >= right;
    }

    throw new Error(`Unable to parse condition: "${s}"`);
  }

  function splitByKeyword(str, kw) {
    const parts = [];
    let cur = '';
    let depth = 0;
    let quote = null;
    let awaitingBetweenAnd = false;
    const regex = new RegExp(`^\\s+${kw}\\s+`, 'i');
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (quote) {
        cur += ch;
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
      if (ch === '(') { depth++; cur += ch; continue; }
      if (ch === ')') { depth--; cur += ch; continue; }
      if (depth === 0) {
        const rest = str.slice(i);
        if (kw.toUpperCase() === 'AND' && /^\s+BETWEEN\s+/i.test(rest)) {
          awaitingBetweenAnd = true;
        }
        const match = rest.match(regex);
        if (match) {
          if (kw.toUpperCase() === 'AND' && awaitingBetweenAnd) {
            awaitingBetweenAnd = false;
            cur += match[0];
            i += match[0].length - 1;
            continue;
          }
          parts.push(cur.trim());
          cur = '';
          i += match[0].length - 1;
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts;
  }

  function evalExprOrField(row, expr) {
    const lit = parseLiteral(expr);
    if (lit !== undefined) return lit;
    return resolveField(row, expr);
  }

  function computeAggregate(rows, fn, arg) {
    const upper = fn.toUpperCase();
    if (upper === 'COUNT') {
      if (arg.trim() === '*') return rows.length;
      return rows.filter(r => resolveField(r, arg) !== null && resolveField(r, arg) !== undefined).length;
    }
    const nums = rows.map(r => Number(resolveField(r, arg))).filter(v => !isNaN(v));
    if (!nums.length) return null;
    if (upper === 'SUM') return Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100;
    if (upper === 'AVG') return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
    if (upper === 'MIN') return Math.min(...nums);
    if (upper === 'MAX') return Math.max(...nums);
    throw new Error(`Unsupported aggregate function: ${fn}`);
  }

  function executeSQL(db, rawSql) {
    const sql = rawSql.trim().replace(/;+\s*$/, '').replace(/\s+/g, ' ');
    if (!sql) throw new Error('Query cannot be empty.');

    // SHOW TABLES
    if (/^SHOW\s+TABLES$/i.test(sql)) {
      const names = Object.keys(db);
      return {
        columns: ['table_name', 'row_count', 'columns'],
        rows: names.map(t => ({ table_name: t, row_count: db[t].rows.length, columns: db[t].columns.length }))
      };
    }

    // DESCRIBE / DESC
    let m = sql.match(/^(?:DESCRIBE|DESC)\s+(\w+)$/i);
    if (m) {
      const t = db[m[1].toLowerCase()];
      if (!t) throw new Error(`Table "${m[1]}" does not exist.`);
      return {
        columns: ['column', 'type'],
        rows: t.columns.map(c => ({ column: c.name, type: c.type }))
      };
    }

    // CREATE TABLE
    m = sql.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s*\((.+)\)$/i);
    if (m) {
      const tname = m[1].toLowerCase();
      if (db[tname]) throw new Error(`Table "${tname}" already exists.`);
      const defs = splitTopLevel(m[2], ',').map(d => {
        const parts = d.trim().split(/\s+/);
        return { name: parts[0], type: parts.slice(1).join(' ') || 'TEXT' };
      });
      db[tname] = { columns: defs, rows: [] };
      return { message: `Table "${tname}" created with ${defs.length} columns.`, columns: ['status'], rows: [{ status: `Created table ${tname}` }] };
    }

    // DROP TABLE
    m = sql.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(\w+)$/i);
    if (m) {
      const tname = m[1].toLowerCase();
      if (!db[tname]) throw new Error(`Table "${tname}" does not exist.`);
      delete db[tname];
      return { message: `Table "${tname}" dropped.`, columns: ['status'], rows: [{ status: `Dropped ${tname}` }] };
    }

    // INSERT INTO
    m = sql.match(/^INSERT\s+INTO\s+(\w+)\s*(?:\(([^)]+)\))?\s*VALUES\s*\((.+)\)$/i);
    if (m) {
      const tname = m[1].toLowerCase();
      const tbl = db[tname];
      if (!tbl) throw new Error(`Table "${tname}" does not exist.`);
      const cols = m[2] ? m[2].split(',').map(c => c.trim()) : tbl.columns.map(c => c.name);
      const vals = splitTopLevel(m[3], ',').map(v => {
        const lit = parseLiteral(v);
        if (lit === undefined) throw new Error(`Invalid literal value: ${v}`);
        return lit;
      });
      if (cols.length !== vals.length) throw new Error(`Column count (${cols.length}) does not match value count (${vals.length}).`);
      const row = {};
      tbl.columns.forEach(c => { row[c.name] = null; });
      cols.forEach((c, i) => { row[c] = vals[i]; });
      tbl.rows.push(row);
      return { message: `1 row inserted into "${tname}".`, columns: ['affected_rows'], rows: [{ affected_rows: 1 }] };
    }

    // UPDATE
    m = sql.match(/^UPDATE\s+(\w+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/i);
    if (m) {
      const tname = m[1].toLowerCase();
      const tbl = db[tname];
      if (!tbl) throw new Error(`Table "${tname}" does not exist.`);
      const assigns = splitTopLevel(m[2], ',').map(a => {
        const idx = a.indexOf('=');
        return { col: a.slice(0, idx).trim(), val: parseLiteral(a.slice(idx + 1).trim()) };
      });
      let count = 0;
      tbl.rows.forEach(row => {
        if (!m[3] || evalCond(row, m[3])) {
          assigns.forEach(a => { row[a.col] = a.val; });
          count++;
        }
      });
      return { message: `${count} row(s) updated in "${tname}".`, columns: ['affected_rows'], rows: [{ affected_rows: count }] };
    }

    // DELETE
    m = sql.match(/^DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i);
    if (m) {
      const tname = m[1].toLowerCase();
      const tbl = db[tname];
      if (!tbl) throw new Error(`Table "${tname}" does not exist.`);
      const before = tbl.rows.length;
      tbl.rows = m[2] ? tbl.rows.filter(r => !evalCond(r, m[2])) : [];
      const diff = before - tbl.rows.length;
      return { message: `${diff} row(s) deleted from "${tname}".`, columns: ['affected_rows'], rows: [{ affected_rows: diff }] };
    }

    // SELECT ... FROM ... [JOIN ...] [WHERE ...] [GROUP BY ...] [HAVING ...] [ORDER BY ...] [LIMIT ...]
    if (/^SELECT\s+/i.test(sql)) {
      const selMatch = sql.match(/^SELECT\s+(DISTINCT\s+)?(.+?)\s+FROM\s+(.+)$/i);
      if (!selMatch) throw new Error('Syntax error: SELECT requires a FROM clause.');
      const isDistinct = Boolean(selMatch[1]);
      const selectClause = selMatch[2].trim();
      let rest = selMatch[3].trim();

      // Extract trailing clauses in reverse order
      let limitVal = null;
      let orderClause = null;
      let havingClause = null;
      let groupClause = null;
      let whereClause = null;

      const limM = rest.match(/^(.*)\s+LIMIT\s+(\d+)$/i);
      if (limM) { rest = limM[1].trim(); limitVal = Number(limM[2]); }

      const ordM = rest.match(/^(.*)\s+ORDER\s+BY\s+(.+)$/i);
      if (ordM) { rest = ordM[1].trim(); orderClause = ordM[2].trim(); }

      const havM = rest.match(/^(.*)\s+HAVING\s+(.+)$/i);
      if (havM) { rest = havM[1].trim(); havingClause = havM[2].trim(); }

      const grpM = rest.match(/^(.*)\s+GROUP\s+BY\s+(.+)$/i);
      if (grpM) { rest = grpM[1].trim(); groupClause = grpM[2].trim(); }

      const whrM = rest.match(/^(.*)\s+WHERE\s+(.+)$/i);
      if (whrM) { rest = whrM[1].trim(); whereClause = whrM[2].trim(); }

      // Parse base table + optional JOINs
      const joinTokens = rest.split(/\s+(?=(?:INNER\s+|LEFT\s+)?JOIN\s+)/i);
      const basePart = joinTokens[0].trim().match(/^(\w+)(?:\s+(?:AS\s+)?(\w+))?$/i);
      if (!basePart) throw new Error(`Invalid table reference: "${joinTokens[0]}"`);
      const baseName = basePart[1].toLowerCase();
      const baseAlias = basePart[2] || baseName;
      if (!db[baseName]) throw new Error(`Table "${basePart[1]}" does not exist.`);

      let workingRows = db[baseName].rows.map(r => {
        const out = {};
        Object.keys(r).forEach(k => { out[`${baseAlias}.${k}`] = r[k]; if (!(k in out)) out[k] = r[k]; });
        return out;
      });

      const baseColOrder = db[baseName].columns.map(c => c.name);
      let hasJoin = false;

      for (let j = 1; j < joinTokens.length; j++) {
        hasJoin = true;
        const jm = joinTokens[j].match(/^(?:(INNER|LEFT)\s+)?JOIN\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?\s+ON\s+(.+)$/i);
        if (!jm) throw new Error(`Invalid JOIN syntax: "${joinTokens[j]}"`);
        const jType = (jm[1] || 'INNER').toUpperCase();
        const tName = jm[2].toLowerCase();
        const tAlias = jm[3] || tName;
        const onExpr = jm[4].trim();
        if (!db[tName]) throw new Error(`Table "${jm[2]}" does not exist.`);

        const nextRows = [];
        workingRows.forEach(lRow => {
          let matched = false;
          db[tName].rows.forEach(rOrig => {
            const combined = Object.assign({}, lRow);
            Object.keys(rOrig).forEach(k => {
              combined[`${tAlias}.${k}`] = rOrig[k];
              if (!(k in combined)) combined[k] = rOrig[k];
            });
            if (evalCond(combined, onExpr)) {
              matched = true;
              nextRows.push(combined);
            }
          });
          if (!matched && jType === 'LEFT') {
            const combined = Object.assign({}, lRow);
            db[tName].columns.forEach(c => { combined[`${tAlias}.${c.name}`] = null; });
            nextRows.push(combined);
          }
        });
        workingRows = nextRows;
      }

      // WHERE
      if (whereClause) {
        workingRows = workingRows.filter(r => evalCond(r, whereClause));
      }

      // Parse SELECT items
      const selectItems = selectClause === '*'
        ? (hasJoin
            ? Object.keys(workingRows[0] || {}).filter(k => k.includes('.'))
            : baseColOrder
          ).map(c => ({ expr: c, alias: c }))
        : splitTopLevel(selectClause, ',').map(item => {
            const am = item.match(/^(.+?)\s+(?:AS\s+)?([a-zA-Z_][\w]*)$/i);
            if (am && !/^(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(item.trim().slice(am[1].length))) {
              return { expr: am[1].trim(), alias: am[2].trim() };
            }
            return { expr: item.trim(), alias: item.trim() };
          });

      const hasAgg = selectItems.some(it => /^(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(it.expr));
      let resultRows = [];

      if (groupClause || hasAgg) {
        const groupCols = groupClause ? splitTopLevel(groupClause, ',') : [];
        const groups = new Map();
        workingRows.forEach(row => {
          const gKey = groupCols.map(c => String(resolveField(row, c))).join('||');
          if (!groups.has(gKey)) groups.set(gKey, []);
          groups.get(gKey).push(row);
        });
        if (groups.size === 0 && !groupClause) groups.set('__all__', []);

        groups.forEach(gRows => {
          const out = {};
          selectItems.forEach(it => {
            const aggM = it.expr.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\((.+)\)$/i);
            if (aggM) {
              out[it.alias] = computeAggregate(gRows, aggM[1], aggM[2]);
            } else {
              out[it.alias] = gRows.length ? resolveField(gRows[0], it.expr) : null;
            }
          });
          // Store raw agg support for HAVING
          if (havingClause) {
            const havPrepared = havingClause.replace(/(COUNT|SUM|AVG|MIN|MAX)\s*\(([^)]+)\)/gi, (_, fn, arg) => {
              return String(computeAggregate(gRows, fn, arg));
            });
            const tempCheck = Object.assign({}, out);
            // Allow referencing alias or evaluated literal
            let pass = true;
            try {
              const simple = havPrepared.match(/^(\d+(?:\.\d+)?)\s*(=|!=|<>|<=|>=|<|>)\s*(\d+(?:\.\d+)?)$/);
              if (simple) {
                const l = Number(simple[1]), r = Number(simple[3]), op = simple[2];
                pass = op === '=' ? l === r : op === '!=' || op === '<>' ? l !== r : op === '<' ? l < r : op === '<=' ? l <= r : op === '>' ? l > r : l >= r;
              } else {
                pass = evalCond(tempCheck, havPrepared);
              }
            } catch (e) { pass = false; }
            if (!pass) return;
          }
          resultRows.push(out);
        });
      } else {
        resultRows = workingRows.map(row => {
          const out = {};
          selectItems.forEach(it => {
            out[it.alias] = resolveField(row, it.expr);
          });
          return out;
        });
      }

      if (isDistinct) {
        const seen = new Set();
        resultRows = resultRows.filter(r => {
          const k = JSON.stringify(r);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }

      if (orderClause) {
        const ordParts = splitTopLevel(orderClause, ',').map(p => {
          const om = p.match(/^(.+?)(?:\s+(ASC|DESC))?$/i);
          return { field: om[1].trim(), dir: (om[2] || 'ASC').toUpperCase() === 'DESC' ? -1 : 1 };
        });
        resultRows.sort((a, b) => {
          for (const op of ordParts) {
            const va = resolveField(a, op.field);
            const vb = resolveField(b, op.field);
            if (va < vb) return -1 * op.dir;
            if (va > vb) return 1 * op.dir;
          }
          return 0;
        });
      }

      if (limitVal !== null) {
        resultRows = resultRows.slice(0, limitVal);
      }

      return {
        columns: selectItems.map(it => it.alias),
        rows: resultRows
      };
    }

    throw new Error('Unsupported SQL statement. Try SELECT, INSERT, UPDATE, DELETE, CREATE TABLE, DROP TABLE, SHOW TABLES, or DESCRIBE.');
  }

  // Expose engine for smoke tests
  CampusVLab.SQLEngine = { createSeedDB, executeSQL };

  const PRESETS = [
    { label: 'All Students', sql: 'SELECT * FROM students ORDER BY cgpa DESC;' },
    { label: 'Top CSE (> 8.5)', sql: "SELECT name, sem, cgpa, city FROM students WHERE dept = 'CSE' AND cgpa > 8.5 ORDER BY cgpa DESC;" },
    { label: 'Group by Dept', sql: 'SELECT dept, COUNT(*) AS student_count, AVG(cgpa) AS avg_cgpa FROM students GROUP BY dept ORDER BY avg_cgpa DESC;' },
    { label: '3-Table JOIN', sql: 'SELECT s.name, c.title, e.grade, e.score FROM students s INNER JOIN enrollments e ON s.id = e.student_id INNER JOIN courses c ON e.course_id = c.id ORDER BY e.score DESC;' },
    { label: 'Insert Student', sql: "INSERT INTO students VALUES (109, 'Meera Nair', 'CSE', 5, 9.1, 'Chennai');" },
    { label: 'Show Tables', sql: 'SHOW TABLES;' }
  ];

  function mount(container) {
    let db = createSeedDB();
    let lastResult = null;
    let history = [];
    let currentSql = PRESETS[0].sql;

    function render(errorMsg, execMs) {
      const tableNames = Object.keys(db);
      container.innerHTML = `
        <div class="dbms-layout">
          <div class="schema-panel">
            <div class="flex-between mb-2">
              <strong class="text-sm">Schema Explorer</strong>
              <button id="sql-reset-db" class="btn btn-ghost btn-sm" style="padding:3px 6px;">Reset DB</button>
            </div>
            ${tableNames.map(t => `
              <div class="schema-table">
                <div class="schema-table-name" data-preview="${t}">
                  <span>${t}</span>
                  <span class="badge badge-slate" style="font-size:10px;padding:1px 5px;">${db[t].rows.length}</span>
                </div>
                ${db[t].columns.map(c => `<div class="schema-col"><span>${c.name}</span><span class="schema-col-type">${c.type}</span></div>`).join('')}
              </div>
            `).join('')}
          </div>

          <div style="min-width:0;">
            <div class="card card-compact mb-3">
              <div class="flex-between mb-2" style="flex-wrap:wrap;">
                <label class="field-label" style="margin:0;">SQL Query Editor <span class="text-muted">(Ctrl + Enter to run)</span></label>
                <div class="flex gap-2">
                  <button id="sql-export" class="btn btn-secondary btn-sm" ${!lastResult || !lastResult.rows.length ? 'disabled' : ''}>${CampusVLab.Icons.get('download', 14)} Export CSV</button>
                  <button id="sql-run" class="btn btn-primary btn-sm">${CampusVLab.Icons.get('play', 14)} Execute SQL</button>
                </div>
              </div>
              <textarea id="sql-editor" class="code-editor" rows="4" spellcheck="false">${esc(currentSql)}</textarea>
              <div class="sql-chip-row">
                ${PRESETS.map((p, i) => `<button class="sql-chip" data-preset="${i}">${esc(p.label)}</button>`).join('')}
              </div>
            </div>

            ${errorMsg ? `<div class="callout mb-3" style="border-left-color:var(--danger);background:var(--danger-soft);"><strong>SQL Error:</strong> ${esc(errorMsg)}</div>` : ''}

            <div class="card card-compact">
              <div class="flex-between mb-2">
                <strong class="text-sm">Query Results ${lastResult ? `<span class="badge badge-green">${lastResult.rows.length} rows</span>` : ''}</strong>
                ${execMs !== undefined ? `<span class="text-sm text-muted mono">${execMs} ms</span>` : ''}
              </div>
              ${lastResult ? `
                ${lastResult.message ? `<div class="callout callout-green mb-2 text-sm">${esc(lastResult.message)}</div>` : ''}
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr>${lastResult.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
                    <tbody>
                      ${lastResult.rows.length
                        ? lastResult.rows.map(r => `<tr>${lastResult.columns.map(c => `<td class="mono text-sm">${r[c] === null || r[c] === undefined ? '<em class="text-muted">NULL</em>' : esc(r[c])}</td>`).join('')}</tr>`).join('')
                        : `<tr><td colspan="${lastResult.columns.length}" class="text-muted" style="text-align:center;">0 rows returned</td></tr>`
                      }
                    </tbody>
                  </table>
                </div>
              ` : `<p class="text-muted text-sm">Click "Execute SQL" to run a query against the live college database.</p>`}
            </div>

            ${history.length ? `
              <div class="card card-compact mt-3">
                <div class="card-title mb-2" style="font-size:13px;">Recent Query History</div>
                <div class="flex" style="flex-direction:column;gap:4px;">
                  ${history.slice(0, 5).map(h => `<code class="text-sm" style="padding:4px 8px;background:var(--surface-alt);border-radius:4px;cursor:pointer;" data-hist="${esc(h)}">${esc(h)}</code>`).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      `;

      function runQuery(q) {
        const sql = (q !== undefined ? q : container.querySelector('#sql-editor').value).trim();
        currentSql = sql;
        const t0 = performance.now();
        try {
          lastResult = executeSQL(db, sql);
          const ms = (performance.now() - t0).toFixed(2);
          history.unshift(sql);
          if (history.length > 10) history.length = 10;

          // Auto-check guided tasks
          const upper = sql.toUpperCase();
          if (upper.includes('FROM STUDENTS') && upper.includes('CSE') && upper.includes('8.5')) CampusVLab.Store.toggleTask('dbms', 'dbms-1', true);
          if (upper.includes('GROUP BY') && upper.includes('AVG(')) CampusVLab.Store.toggleTask('dbms', 'dbms-2', true);
          if (upper.includes('JOIN') && upper.includes('ENROLLMENTS')) CampusVLab.Store.toggleTask('dbms', 'dbms-3', true);
          if (upper.startsWith('INSERT INTO STUDENTS')) CampusVLab.Store.toggleTask('dbms', 'dbms-4', true);

          CampusVLab.Store.addObservation('dbms', {
            cols: [sql.slice(0, 48) + (sql.length > 48 ? '…' : ''), 'SUCCESS', `${lastResult.rows.length} rows`, `${ms} ms`]
          });
          if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
          render(null, ms);
        } catch (err) {
          CampusVLab.Store.addObservation('dbms', {
            cols: [sql.slice(0, 48), 'ERROR', '0 rows', err.message.slice(0, 26)]
          });
          render(err.message);
        }
      }

      container.querySelector('#sql-run').onclick = () => runQuery();
      container.querySelector('#sql-editor').addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          runQuery();
        }
      });
      container.querySelector('#sql-reset-db').onclick = () => {
        db = createSeedDB();
        lastResult = null;
        CampusVLab.UI.toast('College database reset to default seed state', 'success');
        render();
      };
      container.querySelector('#sql-export').onclick = () => {
        if (!lastResult) return;
        CampusVLab.UI.downloadCSV(
          'sql_query_result.csv',
          lastResult.columns,
          lastResult.rows.map(r => lastResult.columns.map(c => r[c]))
        );
      };
      container.querySelectorAll('[data-preset]').forEach(btn => {
        btn.onclick = () => runQuery(PRESETS[Number(btn.dataset.preset)].sql);
      });
      container.querySelectorAll('[data-preview]').forEach(el => {
        el.onclick = () => runQuery(`SELECT * FROM ${el.dataset.preview};`);
      });
      container.querySelectorAll('[data-hist]').forEach(el => {
        el.onclick = () => {
          container.querySelector('#sql-editor').value = el.dataset.hist;
        };
      });
    }

    // Run initial query so results immediately impress the guide
    lastResult = executeSQL(db, PRESETS[0].sql);
    render(null, '0.18');
  }

  CampusVLab.Registry.registerLabEngine('dbms', { mount });
})();
