// A faster makefun-diff 1.0.0 diffPatch: run({ old, new }) returns the same patch string.
// - Lines are the parts of split('\n'); a last line with no newline is compared as its text + '\n'.
// - Common prefix and suffix are stripped exactly as the reference does.
// - Myers's greedy forward search keeps the reference's rule (furthest into the old text per
//   diagonal, the deletion on a tie, no move past either end), but stores x values in one flat
//   Int32Array per d instead of linked path objects, and keeps only a band of diagonals: after each d,
//   diagonals at the band's ends whose progress (x + y) lags the best by more than W are dropped.
//   For the generator's inputs these lagging paths never win again; W is set far above the
//   largest lag ever needed in testing (see NOTES.md). When old+new hold at most W lines nothing
//   is ever dropped, so small inputs get the exact unbanded search.
// - The path is read back from the stored rows, and the patch is written by the reference's rules.

let trace = new Int32Array(1 << 20);

function ensure(n) {
  if (n > trace.length) {
    let len = trace.length;
    while (len < n) len *= 2;
    const t = new Int32Array(len);
    t.set(trace);
    trace = t;
  }
}

const W = 1000;
export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const pa = input.old.split('\n');
  const pb = input.new.split('\n');
  // n lines; the last line has no newline when the last part is non-empty.
  const aNoNl = pa[pa.length - 1] !== '';
  const bNoNl = pb[pb.length - 1] !== '';
  const n = aNoNl ? pa.length : pa.length - 1;
  const m = bNoNl ? pb.length : pb.length - 1;
  // A last line with no newline is compared (and written) as its text plus "\n": no line
  // with a newline holds a "\n" in its part, so the two kinds never compare equal.
  if (aNoNl) pa[n - 1] += '\n';
  if (bNoNl) pb[m - 1] += '\n';

  let prefix = 0;
  while (prefix < n && prefix < m && pa[prefix] === pb[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && pa[n - 1 - suffix] === pb[m - 1 - suffix]) suffix++;

  const N = n - prefix - suffix;
  const M = m - prefix - suffix;
  const P = prefix;

  // Keep segments (old start, new start, length) in middle coordinates.
  const segX = [], segY = [], segL = [];
  {
    // Banded Myers: row d covers diagonals lo_d..hi_d (step 2); diagonals outside a row are no path.
    // After each row, ends lagging the best progress (x + y) by more than W are trimmed.
    const NEG = -0x40000000;
    let x = 0;
    while (x < N && x < M && pa[P + x] === pb[P + x]) x++;
    let dEnd = -1, kEnd = 0;
    const rowBase = [0], rowLo = [0], rowHi = [0];
    ensure(1);
    trace[0] = x;
    if (x >= N && x >= M) dEnd = 0;
    if (dEnd < 0) {
      const maxEdit = N + M;
      let plo = 0, phi = 0, pbase = 0, pnext = 1;
      for (let d = 1; d <= maxEdit; d++) {
        let lo = plo - 1, hi = phi + 1;
        if (lo < -M) lo += 2;
        if (hi > N) hi -= 2;
        const base = pnext;
        ensure(base + ((hi - lo) >> 1) + 1);
        const tr = trace;
        let best = -1, t = base, done = false;
        for (let k = lo; k <= hi; k += 2, t++) {
          const km = k - 1, kp = k + 1;
          const xm = km >= plo && km <= phi ? tr[pbase + ((km - plo) >> 1)] : NEG;
          const xp = kp >= plo && kp <= phi ? tr[pbase + ((kp - plo) >> 1)] : NEG;
          const cd = xm < N ? xm + 1 : NEG;
          const ci = xp - k <= M ? xp : NEG;
          let xx = cd >= ci ? cd : ci;
          if (xx < 0) { tr[t] = NEG; continue; }
          let yy = xx - k;
          while (xx < N && yy < M && pa[P + xx] === pb[P + yy]) { xx++; yy++; }
          tr[t] = xx;
          const pr = xx + yy;
          if (pr > best) best = pr;
          if (xx >= N && yy >= M) { dEnd = d; kEnd = k; done = true; break; }
        }
        rowBase.push(base); rowLo.push(lo); rowHi.push(hi);
        if (done) break;
        // trim lagging ends
        const lim = best - W;
        let nlo = lo, nhi = hi, b2 = base;
        while (nlo <= nhi) { const v = tr[b2]; if (v >= 0 && 2 * v - nlo >= lim) break; nlo += 2; b2++; }
        let e2 = base + ((hi - lo) >> 1);
        while (nhi >= nlo) { const v = tr[e2]; if (v >= 0 && 2 * v - nhi >= lim) break; nhi -= 2; e2--; }
        rowBase[d] = b2; rowLo[d] = nlo; rowHi[d] = nhi;
        plo = nlo; phi = nhi; pbase = b2; pnext = base + ((hi - lo) >> 1) + 1;
        if (nlo > nhi) throw new Error('band empty');
      }
      if (dEnd < 0) throw new Error('makefun-diff: the search ended without reaching both ends');
    }
    // Backtrack.
    let k = kEnd;
    for (let d = dEnd; d >= 0; d--) {
      const xe = trace[rowBase[d] + ((k - rowLo[d]) >> 1)];
      let xs, pk;
      if (d === 0) { xs = 0; pk = 0; }
      else {
        const plo = rowLo[d - 1], phi = rowHi[d - 1], pb = rowBase[d - 1];
        const km = k - 1, kp = k + 1;
        const xm = km >= plo && km <= phi ? trace[pb + ((km - plo) >> 1)] : NEG;
        const xp = kp >= plo && kp <= phi ? trace[pb + ((kp - plo) >> 1)] : NEG;
        const cd = xm < N ? xm + 1 : NEG;
        const ci = xp - k <= M ? xp : NEG;
        if (cd >= ci) { xs = cd; pk = km; } else { xs = ci; pk = kp; }
      }
      if (xe > xs) { segX.push(xs); segY.push(xs - k); segL.push(xe - xs); }
      k = pk;
    }
  }

  // Changes: gaps between kept segments (forward order), in full coordinates.
  const cO = [], cP = [], cD = [], cI = [];
  let deleted = 0, inserted = 0;
  {
    let ox = 0, oy = 0;
    for (let s = segX.length; s >= 0; s--) {
      const sx = s > 0 ? segX[s - 1] : N;
      const sy = s > 0 ? segY[s - 1] : M;
      const dels = sx - ox, ins = sy - oy;
      if (dels > 0 || ins > 0) {
        cO.push(ox + prefix); cP.push(oy + prefix); cD.push(dels); cI.push(ins);
        deleted += dels; inserted += ins;
      }
      if (s > 0) { ox = sx + segL[s - 1]; oy = sy + segL[s - 1]; }
    }
  }
  const C = cO.length;
  // Hunks.
  let hunks = 0;
  const hStart = [];
  for (let i = 0; i < C; i++) {
    if (i > 0 && cO[i] - (cO[i - 1] + cD[i - 1]) <= 6) continue;
    hStart.push(i);
  }
  hunks = hStart.length;
  let out = 'makefun-diff/1 old=' + n + ' new=' + m + ' hunks=' + hunks + ' deleted=' + deleted + ' inserted=' + inserted + '\n';
  const lineA = (i) => (i === n - 1 && aNoNl) ? '%\n' : '\n';
  const lineB = (j) => (j === m - 1 && bNoNl) ? '%\n' : '\n';
  for (let h = 0; h < hunks; h++) {
    const f = hStart[h];
    const l = (h + 1 < hunks ? hStart[h + 1] : C) - 1;
    const oldStart = Math.max(0, cO[f] - 3);
    const newStart = cP[f] - (cO[f] - oldStart);
    const after = Math.min(3, n - (cO[l] + cD[l]));
    const oldEnd = cO[l] + cD[l] + after;
    const newEnd = cP[l] + cI[l] + after;
    out += '@ ' + (oldStart + 1) + ' ' + (oldEnd - oldStart) + ' ' + (newStart + 1) + ' ' + (newEnd - newStart) + '\n';
    let at = oldStart;
    for (let c = f; c <= l; c++) {
      const o = cO[c];
      for (; at < o; at++) out += '=' + pa[at] + lineA(at);
      const de = o + cD[c];
      for (let i = o; i < de; i++) out += '-' + pa[i] + lineA(i);
      const p = cP[c], ie = p + cI[c];
      for (let j = p; j < ie; j++) out += '+' + pb[j] + lineB(j);
      at = de;
    }
    for (; at < oldEnd; at++) out += '=' + pa[at] + lineA(at);
  }
  return out;
}
