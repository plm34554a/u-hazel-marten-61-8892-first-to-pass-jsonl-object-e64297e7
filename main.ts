// JSONL object filter.
//
// Reads the only file in /input (<id>.in) and writes /output/<id>.out
// containing, in input order, exactly those lines that parse (RFC 8259)
// as a single JSON value whose top level is an object.
//
// Lines are split on LF (0x0A) only: a CR is an ordinary byte of its
// line, a last line without an LF still counts, and a trailing LF does
// not create an extra line. Kept lines are written byte-for-byte as
// read, each followed by one LF. Everything else is dropped. When no
// line passes, an empty output file is still written.
//
// The input is handled as raw bytes so kept lines round-trip exactly;
// each candidate line is decoded as UTF-8 only for JSON.parse, which
// accepts exactly what the RFC 8259 grammar accepts.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const LF = 0x0a;
const CR = 0x0d;
const SPACE = 0x20;
const TAB = 0x09;
const LBRACE = 0x7b; // {

function main(): void {
  // The spec guarantees exactly one file in /input; sort so the choice
  // is deterministic even if that ever changes.
  const all = readdirSync("/input").sort();
  const names = all.filter((n) => n.endsWith(".in"));
  const name = names.length > 0 ? names[0] : all[0];
  const id = name.endsWith(".in") ? name.slice(0, -3) : name;

  const data: Buffer = readFileSync("/input/" + name);
  const kept: Buffer[] = [];
  let keptBytes = 0;
  const lfBuf = Buffer.from([LF]);

  let start = 0;
  while (start < data.length) {
    let end = data.indexOf(LF, start);
    const hasLf = end !== -1;
    if (!hasLf) end = data.length;

    // Quick check: the first byte that is not JSON white space
    // (space, tab, CR; LF cannot occur inside a line) must be '{'
    // for the line to possibly be an object. Anything else — arrays,
    // strings, numbers, literals, blank lines, malformed lines whose
    // first token is not an object — is dropped without parsing.
    let i = start;
    while (i < end && (data[i] === SPACE || data[i] === TAB || data[i] === CR)) {
      i++;
    }
    if (i < end && data[i] === LBRACE) {
      const line = data.toString("utf8", start, end);
      try {
        const value: unknown = JSON.parse(line);
        if (typeof value === "object" && value !== null && !Array.isArray(value)) {
          kept.push(data.subarray(start, end), lfBuf);
          keptBytes += end - start + 1;
        }
      } catch {
        // Malformed JSON: drop the line.
      }
    }

    if (!hasLf) break;
    start = end + 1;
  }

  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/" + id + ".out", Buffer.concat(kept, keptBytes));
}

main();
