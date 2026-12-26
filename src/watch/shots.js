// Watch mode: the camera's places. Each rig is fn(u, out) with u = seconds since the shot began.
const FLOOR = 0.42, TABLE = 0.781;

export function rigs(S) {
  const { fit, aspect } = S, tall = () => aspect() < 0.8, wide = () => aspect() > 2;
  const table = {
    /** The viewer's seat: own tiles close in front, the table and three sages beyond. `push` leans in. */
    seat: ({ push = 0, sway = 1, side = 0 } = {}) => (u, o) => {
      const k = push * Math.min(1, u / 9), n = tall();
      o.p.set(side + Math.sin(u * 0.11) * 0.035 * sway, TABLE + (n ? 0.82 : wide() ? 0.33 : 0.375) - k * 0.05, (n ? 1.32 : 1.1) - k * (n ? 0.03 : 0.09));
      o.l.set(side * 0.15 + Math.sin(u * 0.09 + 1) * 0.02 * sway, TABLE + (n ? 0.02 : 0.15) - k * 0.04, n ? 0.12 : 0.0); o.fov = n ? 74 : fit(42, 1.778, 62); o.float = 0.003;
    },
    /** High over the table: the walls, the discards, everybody's row. */
    high: ({ a = 0.5, turn = 0.03 } = {}) => (u, o) => { const g = a + u * turn, n = tall(); o.p.set(Math.sin(g) * 0.78, TABLE + (n ? 1.5 : 0.98), Math.cos(g) * 0.78); o.l.set(0, TABLE, 0.0); o.fov = n ? 60 : fit(44); o.float = 0.004; },
    /** Close across the discards, almost at tile height. */
    low: ({ a = 0.55, turn = -0.025, r = 0.66, h = 0.16 } = {}) => (u, o) => { const g = a + u * turn; o.p.set(Math.sin(g) * r, TABLE + h + u * 0.002, Math.cos(g) * r); o.l.set(-Math.sin(g) * 0.12, TABLE + 0.03, -Math.cos(g) * 0.12); o.fov = fit(34, 1.778, 58); o.float = 0.003; },
    /** One sage across the table, tiles in the foreground. */
    sage: (p, { off = 0.42, r = 0.72, h = 0.4, fov = 34, turn = 0.012 } = {}) => (u, o) => {
      const s = p * Math.PI / 2, g = s + Math.PI - off + u * turn; o.p.set(Math.sin(g) * r, TABLE + h, Math.cos(g) * r);
      o.l.set(Math.sin(s) * 0.7, TABLE + 0.17, Math.cos(s) * 0.7); o.fov = fit(fov, 1.778, 56); o.float = 0.004;
    },
    /** Over the winner's own row, looking down at the open hand. */
    reveal: (p) => (u, o) => { const s = p * Math.PI / 2, n = tall(), k = Math.min(1, u / 7) * 0.05, g = s + 0.05 - u * 0.008; o.p.set(Math.sin(g) * 0.88, TABLE + (n ? 1.16 : 0.5) - k, Math.cos(g) * 0.88); o.l.set(Math.sin(s) * 0.47, TABLE, Math.cos(s) * 0.47); o.fov = n ? 73 : fit(39, 1.778, 64); o.float = 0.002; },
    /** Behind the play screen: the three sages and the garden in the upper half. */
    behind: () => (u, o) => { const n = tall(); o.p.set(Math.sin(u * 0.09) * 0.2, TABLE + 0.42, 1.42); o.l.set(Math.sin(u * 0.09) * 0.05, TABLE - (n ? 0.1 : 0.2), 0); o.fov = fit(52, 1.778, 74); o.float = 0.006; },
    /** Inside the pavilion, all four at the table. */
    room: ({ a = 0.7, turn = 0.03, r = 2.15, h = 1.15, fov = 40 } = {}) => (u, o) => { const g = a + u * turn; o.p.set(Math.sin(g) * r, FLOOR + h, Math.cos(g) * r); o.l.set(0, FLOOR + 0.5, 0); o.fov = fit(fov, 1.6, 70); o.float = 0.012; },
  };
  const garden = {
    /** From p0/l0 to p1/l1 over `secs`, gently eased at both ends. */
    move: (p0, p1, l0, l1, secs, fov = 38, { float = 0.05, a = 1.5 } = {}) => (u, o) => {
      let f = Math.min(1, u / secs); f = f * 0.65 + (f * f * (3 - 2 * f)) * 0.35;
      for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) { o.p[k] = p0[i] + (p1[i] - p0[i]) * f; o.l[k] = l0[i] + (l1[i] - l0[i]) * f; } o.fov = fit(fov, a, 66); o.float = float;
    },
    orbit: (a0, turn, r, h, ly = 1.3, fov = 38, { rise = 0, inward = 0 } = {}) => (u, o) => { const g = a0 + u * turn, R = (r - u * inward) * (tall() ? 1.2 : 1); o.p.set(Math.sin(g) * R, h + u * rise, Math.cos(g) * R); o.l.set(0, ly, 0); o.fov = fit(fov, 1.6, 66); o.float = 0.06; },
  };
  return { table, garden };
}
