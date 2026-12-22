// client/src/utils/sim8085.js
// Clean, beginner-friendly Intel 8085 Microprocessor Simulator (hex values)

export function createInitial8085() {
  return {
    regs: { A: 0, B: 0, C: 0, D: 0, E: 0, H: 0, L: 0 },
    flags: { Z: 0, S: 0, P: 0, CY: 0 },
    memory: {},
    pc: 0,
    halted: false,
    trace: []
  };
}

export function hex2(n) {
  return ((n ?? 0) & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

function parityBit(v) {
  let bits = 0;
  for (let i = 0; i < 8; i++) if ((v >> i) & 1) bits++;
  return bits % 2 === 0 ? 1 : 0;
}

function setFlags(state, val, cy = null) {
  const b = val & 0xff;
  state.flags.Z = b === 0 ? 1 : 0;
  state.flags.S = (b & 0x80) ? 1 : 0;
  state.flags.P = parityBit(b);
  if (cy !== null) state.flags.CY = cy ? 1 : 0;
}

function parseHex(tok) {
  return parseInt(String(tok || "0").replace(/H$/i, ""), 16) || 0;
}

export function parse8085Program(source) {
  return String(source || "")
    .split(/\r?\n/)
    .map((l) => l.split(";")[0].trim())
    .filter(Boolean);
}

export function step8085(state, lines) {
  if (state.halted || state.pc >= lines.length) {
    state.halted = true;
    return state;
  }

  const next = {
    regs: { ...state.regs },
    flags: { ...state.flags },
    memory: { ...state.memory },
    pc: state.pc,
    halted: false,
    trace: [...state.trace]
  };

  const line = lines[next.pc];
  const parts = line.replace(/,/g, " ").trim().split(/\s+/);
  const op = parts[0].toUpperCase();
  const r1 = (parts[1] || "").toUpperCase();
  const r2 = (parts[2] || "").toUpperCase();

  try {
    if (op === "MVI" && r1 in next.regs) {
      next.regs[r1] = parseHex(r2) & 0xff;
    } else if (op === "MOV" && r1 in next.regs && r2 in next.regs) {
      next.regs[r1] = next.regs[r2];
    } else if (op === "ADD" && r1 in next.regs) {
      const sum = next.regs.A + next.regs[r1];
      setFlags(next, sum, sum > 0xff);
      next.regs.A = sum & 0xff;
    } else if (op === "ADI") {
      const sum = next.regs.A + (parseHex(r1) & 0xff);
      setFlags(next, sum, sum > 0xff);
      next.regs.A = sum & 0xff;
    } else if (op === "SUB" && r1 in next.regs) {
      const diff = next.regs.A - next.regs[r1];
      setFlags(next, diff, diff < 0);
      next.regs.A = diff & 0xff;
    } else if (op === "SUI") {
      const diff = next.regs.A - (parseHex(r1) & 0xff);
      setFlags(next, diff, diff < 0);
      next.regs.A = diff & 0xff;
    } else if (op === "INR" && r1 in next.regs) {
      const v = (next.regs[r1] + 1) & 0xff;
      setFlags(next, v);
      next.regs[r1] = v;
    } else if (op === "DCR" && r1 in next.regs) {
      const v = (next.regs[r1] - 1) & 0xff;
      setFlags(next, v);
      next.regs[r1] = v;
    } else if (op === "CMA") {
      next.regs.A = (~next.regs.A) & 0xff;
    } else if (op === "ANA" && r1 in next.regs) {
      next.regs.A = next.regs.A & next.regs[r1];
      setFlags(next, next.regs.A, false);
    } else if (op === "ORA" && r1 in next.regs) {
      next.regs.A = next.regs.A | next.regs[r1];
      setFlags(next, next.regs.A, false);
    } else if (op === "XRA" && r1 in next.regs) {
      next.regs.A = next.regs.A ^ next.regs[r1];
      setFlags(next, next.regs.A, false);
    } else if (op === "STA") {
      const addr = parseHex(r1).toString(16).toUpperCase().padStart(4, "0") + "H";
      next.memory[addr] = hex2(next.regs.A);
    } else if (op === "LDA") {
      const addr = parseHex(r1).toString(16).toUpperCase().padStart(4, "0") + "H";
      next.regs.A = parseHex(next.memory[addr] || "00") & 0xff;
    } else if (op === "NOP") {
      // do nothing
    } else if (op === "HLT") {
      next.halted = true;
      next.trace.push(`[PC=${next.pc}] HLT -> Halted`);
      next.pc += 1;
      return next;
    } else {
      next.trace.push(`[PC=${next.pc}] Unsupported: ${line}`);
      next.pc += 1;
      return next;
    }
    next.trace.push(`[PC=${next.pc}] ${line}  | A=${hex2(next.regs.A)} B=${hex2(next.regs.B)} C=${hex2(next.regs.C)}`);
    next.pc += 1;
    if (next.pc >= lines.length) next.halted = true;
  } catch (e) {
    next.trace.push(`Error at ${line}: ${e.message}`);
    next.halted = true;
  }
  return next;
}

export function runAll8085(source) {
  const lines = parse8085Program(source);
  let state = createInitial8085();
  let guard = 0;
  while (!state.halted && guard < 200) {
    state = step8085(state, lines);
    guard++;
  }
  return state;
}
