var W = Object.defineProperty;
var z = (s, t, e) => t in s ? W(s, t, { enumerable: !0, configurable: !0, writable: !0, value: e }) : s[t] = e;
var u = (s, t, e) => z(s, typeof t != "symbol" ? t + "" : t, e);
import { app as P, ipcMain as m, BrowserWindow as E } from "electron";
import { createRequire as X } from "node:module";
import { fileURLToPath as q } from "node:url";
import p from "node:path";
import { SerialPort as O } from "serialport";
import { EventEmitter as G } from "node:events";
import * as _ from "node:fs";
function C(s) {
  let t = 65535;
  for (let e = 0; e < s.length; e++) {
    t ^= s[e];
    for (let n = 0; n < 8; n++)
      t & 1 ? t = t >> 1 ^ 40961 : t >>= 1;
  }
  return { low: t & 255, high: t >> 8 & 255 };
}
function J(s) {
  const t = Buffer.alloc(6);
  t[0] = s & 255, t[1] = 3, t[2] = 0, t[3] = 0, t[4] = 0, t[5] = 255;
  const { low: e, high: n } = C(t);
  return Buffer.from([...t, e, n]);
}
function L(s, t, e) {
  const n = Buffer.alloc(6);
  n[0] = s & 255, n[1] = 6, n[2] = t >> 8 & 255, n[3] = t & 255, n[4] = e >> 8 & 255, n[5] = e & 255;
  const { low: r, high: i } = C(n);
  return Buffer.from([...n, r, i]);
}
function H(s) {
  if (s.length < 3) return !1;
  const t = s.slice(0, s.length - 2), e = s[s.length - 2], n = s[s.length - 1], { low: r, high: i } = C(t);
  return r === e && i === n;
}
const k = {
  SET_ADDRESS: 2e3,
  SET_BAUDRATE: 2001
}, Y = {
  9600: 0,
  19200: 1,
  38400: 2,
  57600: 3,
  115200: 4
}, K = [9600, 19200, 38400, 57600, 115200];
function Q(s, t) {
  const e = x(s);
  if (s.length < 5)
    return null;
  const n = s;
  if (!H(n))
    return console.warn("[dataParser] CRC mismatch", e), null;
  const r = n[0], i = n[1], c = n[2];
  if (c !== 40 && c !== 35 && console.log(`[dataParser] Info: Received non-standard data length: ${c} (expected 0x28 or 0x23)`), i !== 3)
    return console.warn("[dataParser] Unexpected function code", i), null;
  if (t !== void 0 && r !== t)
    return null;
  const o = n.slice(3, 3 + c), a = ee(o, 0, 7), l = o.length >= 11 ? o.readUInt32BE(7) : 0, f = te(l), g = o.length >= 15 ? y(o, 11) : 0, d = o.length >= 19 ? y(o, 15) : 0, D = o.length >= 23 ? y(o, 19) : 0, B = o.length >= 27 ? y(o, 23) : 0, w = o.length >= 31 ? y(o, 27) : 0, T = o.length >= 35 ? y(o, 31) : 0;
  return {
    address: r,
    serialNumber: a,
    firmwareVersion: f,
    doseRate: S(g, 4),
    cpsLow: S(d, 2),
    doseRateLow: S(D, 4),
    cpsHigh: S(B, 2),
    doseRateHigh: S(w, 4),
    analogOutput: S(T, 2),
    timestamp: Date.now(),
    rawHex: e
  };
}
function Z(s) {
  return !(s.length < 8 || !H(s.slice(0, 8)));
}
function ee(s, t, e) {
  return s.length < e ? "" : s.slice(t, e).toString("ascii").replace(/\x00/g, "").trim();
}
function te(s) {
  return s.toString(16).toUpperCase().padStart(8, "0");
}
function y(s, t) {
  return s.length < t + 4 ? 0 : s.readFloatLE(t);
}
function S(s, t) {
  return !isFinite(s) || isNaN(s) ? 0 : Math.round(s * Math.pow(10, t)) / Math.pow(10, t);
}
function x(s) {
  return Array.from(s).map((t) => t.toString(16).toUpperCase().padStart(2, "0")).join(" ");
}
const v = p.join(P.getPath("userData"), "logs");
_.existsSync(v) || _.mkdirSync(v, { recursive: !0 });
function N(s = /* @__PURE__ */ new Date()) {
  const t = s.getFullYear(), e = String(s.getMonth() + 1).padStart(2, "0"), n = String(s.getDate()).padStart(2, "0");
  return p.join(v, `sensor_data_${t}-${e}-${n}.csv`);
}
class M {
  /**
   * Append a single sensor data entry to the daily CSV
   */
  static appendData(t, e) {
    const n = N();
    !_.existsSync(n) && _.writeFileSync(n, `timestamp,portId,serialNumber,doseRate,analogOutput
`, "utf-8");
    const { timestamp: i, serialNumber: c, doseRate: o, analogOutput: a } = e, l = `${i},"${t}","${c || ""}",${o || 0},${a || 0}
`;
    _.appendFile(n, l, "utf-8", (f) => {
      f && console.error("[CsvManager] Failed to append data", f);
    });
  }
  /**
   * Reads data from today's CSV (and optionally previous days depending on time range)
   * A more robust version would check multiple days if startTime spans across days.
   */
  static async readHistoricalData(t, e, n) {
    return new Promise((r) => {
      const i = new Date(e), c = new Date(n), o = [], a = new Date(i);
      for (a.setHours(0, 0, 0, 0); a <= c; )
        o.push(N(a)), a.setDate(a.getDate() + 1);
      const l = [];
      for (const f of o)
        if (_.existsSync(f))
          try {
            const d = _.readFileSync(f, "utf-8").trim().split(`
`);
            for (let D = 1; D < d.length; D++) {
              const B = d[D];
              if (!B) continue;
              const w = B.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
              if (w.length >= 7) {
                const T = parseInt(w[0], 10);
                w[1].replace(/"/g, "") === t && T >= e && T <= n && l.push({
                  address: 0,
                  // Mock for history
                  firmwareVersion: "",
                  cpsLow: 0,
                  doseRateLow: 0,
                  cpsHigh: 0,
                  doseRateHigh: 0,
                  rawHex: "",
                  timestamp: T,
                  serialNumber: w[2].replace(/"/g, ""),
                  doseRate: parseFloat(w[3]) || 0,
                  analogOutput: parseFloat(w[4]) || 0
                });
              }
            }
          } catch (g) {
            console.error("[CsvManager] Failed reading", f, g);
          }
      r(l);
    });
  }
}
class I extends G {
  constructor(e) {
    super();
    u(this, "portPath");
    u(this, "port", null);
    u(this, "rxBuffer", Buffer.alloc(0));
    // List of connected configs using this COM port
    u(this, "configs", /* @__PURE__ */ new Map());
    u(this, "currentPollIndex", 0);
    u(this, "connected", !1);
    // Per-config response tracking
    u(this, "internalHasResponse", /* @__PURE__ */ new Map());
    u(this, "lastRxTime", /* @__PURE__ */ new Map());
    // Polling timers
    u(this, "pollTimer", null);
    u(this, "checkResponseTimer", null);
    u(this, "expectingResponseFor", null);
    u(this, "lastDataTimestamp", 0);
    u(this, "lastSerialNumbers", /* @__PURE__ */ new Map());
    this.portPath = e;
  }
  /**
   * List all available COM ports
   */
  static async listPorts() {
    return (await O.list()).map((n) => ({ path: n.path, manufacturer: n.manufacturer }));
  }
  /**
   * Connect to a serial port (if not already open) and add a configuration to poll
   */
  async connect(e) {
    if (this.configs.set(e.id, e), this.internalHasResponse.set(e.id, !1), this.lastRxTime.set(e.id, Date.now()), this.port && this.port.isOpen) {
      this.connected = !0, this._emitStatusFor(e.id);
      return;
    }
    if (!this.connected)
      return new Promise((n, r) => {
        this.port = new O({
          path: this.portPath,
          baudRate: e.baudRate,
          dataBits: 8,
          parity: "none",
          stopBits: 1,
          autoOpen: !1
        }), this.port.open((i) => {
          if (i) {
            this.configs.delete(e.id), r(i);
            return;
          }
          this.connected = !0, this._emitAllStatus(), this.port.on("data", (c) => this._onData(c)), this.port.on("error", (c) => {
            this._emitLog({ type: "ERROR", message: c.message, timestamp: Date.now() });
          }), this.port.on("close", () => {
            this.connected = !1, this.internalHasResponse.clear(), this._emitAllStatus(), this._stopPolling();
          }), this._startPolling(), n();
        });
      });
  }
  getPortPath() {
    return this.portPath;
  }
  getConfigs() {
    return Array.from(this.configs.values());
  }
  /**
   * Remove a config from polling. If no configs left, close the port.
   */
  async disconnect(e) {
    this.configs.delete(e), this.internalHasResponse.delete(e), this.lastRxTime.delete(e), this.emit("status", {
      portId: e,
      connected: !1,
      hasResponse: !1,
      path: this.portPath
    }), this.configs.size === 0 && await this.disconnectAll();
  }
  /**
   * Close the physical port and stop all polling
   */
  async disconnectAll() {
    this._stopPolling();
    for (const e of this.configs.keys())
      this.emit("status", {
        portId: e,
        connected: !1,
        hasResponse: !1,
        path: this.portPath
      });
    return this.configs.clear(), new Promise((e) => {
      this.port && this.port.isOpen ? this.port.close(() => {
        this.connected = !1, this.internalHasResponse.clear(), this.port = null, e();
      }) : (this.connected = !1, this.internalHasResponse.clear(), this.port = null, e());
    });
  }
  isConnected() {
    return this.connected;
  }
  /**
   * Send a write command for a specific config
   */
  async setDeviceAddress(e, n) {
    const r = this.configs.get(e);
    if (!this.port || !this.port.isOpen || !r) return !1;
    const i = L(r.address, k.SET_ADDRESS, n);
    return this._sendAndWaitAck(i, e);
  }
  /**
   * Send a write command for a specific config
   */
  async setDeviceBaudrate(e, n) {
    const r = this.configs.get(e);
    if (!this.port || !this.port.isOpen || !r) return !1;
    const i = Y[n];
    if (i === void 0) return !1;
    const c = L(r.address, k.SET_BAUDRATE, i);
    return this._sendAndWaitAck(c, e);
  }
  // ─── Private ──────────────────────────────────────────────────────────────
  _emitLog(e, n) {
    if (n) {
      const r = e.serialNumber || this.lastSerialNumbers.get(n);
      this.emit("log", n, { ...e, portId: n, serialNumber: r });
      return;
    }
    for (const r of this.configs.keys()) {
      const i = e.serialNumber || this.lastSerialNumbers.get(r);
      this.emit("log", r, { ...e, portId: r, serialNumber: i });
    }
  }
  _emitStatusFor(e) {
    const n = {
      portId: e,
      connected: this.connected,
      hasResponse: this.internalHasResponse.get(e) || !1,
      path: this.portPath
    };
    this.emit("status", n);
  }
  _emitAllStatus() {
    for (const e of this.configs.keys())
      this._emitStatusFor(e);
  }
  _startPolling() {
    this.configs.size !== 0 && (this.currentPollIndex = 0, this._scheduleNextPoll(100), this.checkResponseTimer || (this.checkResponseTimer = setInterval(() => {
      if (!this.connected) return;
      const e = Date.now();
      for (const [n, r] of this.lastRxTime.entries())
        e - r > 3e3 && this.internalHasResponse.get(n) && (this.internalHasResponse.set(n, !1), this._emitStatusFor(n));
    }, 2e3)));
  }
  _stopPolling() {
    this.pollTimer && (clearTimeout(this.pollTimer), this.pollTimer = null), this.checkResponseTimer && (clearInterval(this.checkResponseTimer), this.checkResponseTimer = null), this.expectingResponseFor = null;
  }
  _scheduleNextPoll(e) {
    this.pollTimer && clearTimeout(this.pollTimer), this.pollTimer = setTimeout(() => this._poll(), e);
  }
  _poll() {
    if (!this.port || !this.port.isOpen || this.configs.size === 0) return;
    const e = Array.from(this.configs.values());
    this.currentPollIndex >= e.length && (this.currentPollIndex = 0);
    const n = e[this.currentPollIndex];
    this.currentPollIndex++, this.expectingResponseFor = n.id;
    const r = J(n.address);
    this.port.write(r), this._emitLog({
      type: "TX",
      hex: x(r),
      timestamp: Date.now()
    }, n.id);
    const i = Math.max(200, n.pollingInterval / e.length);
    this._scheduleNextPoll(i);
  }
  _onData(e) {
    const n = Date.now(), r = x(e);
    for (n - (this.lastDataTimestamp || 0) > 500 && this.rxBuffer.length > 0 && (this._emitLog({
      type: "ERROR",
      message: `Stale buffer cleared (${this.rxBuffer.length} bytes)`,
      hex: x(this.rxBuffer),
      timestamp: n
    }, this.expectingResponseFor || void 0), this.rxBuffer = Buffer.alloc(0)), this.lastDataTimestamp = n, this._emitLog({
      type: "RX",
      hex: r,
      message: `Received ${e.length} bytes raw`,
      timestamp: n
    }, this.expectingResponseFor || void 0), this.rxBuffer = Buffer.concat([this.rxBuffer, e]); this.rxBuffer.length >= 3; ) {
      const i = this.rxBuffer[0], c = this.rxBuffer[1], o = Array.from(this.configs.values()).find((l) => l.address === i), a = (o == null ? void 0 : o.id) || this.expectingResponseFor || void 0;
      if (c > 128)
        if (this.rxBuffer.length >= 5) {
          const l = this.rxBuffer.slice(0, 5);
          this._emitLog({
            type: "ERROR",
            message: `Modbus Error: FC ${c.toString(16)}, Code ${l[2]}`,
            hex: x(l),
            timestamp: Date.now()
          }, a), this.rxBuffer = this.rxBuffer.slice(5), a && this._updateResponseStatus(a);
          continue;
        } else break;
      if (c === 3) {
        const l = this.rxBuffer[2], f = l + 5;
        if (this.rxBuffer.length >= f) {
          const g = this.rxBuffer.slice(0, f), d = Q(g, i);
          d && a ? (d.serialNumber && this.lastSerialNumbers.set(a, d.serialNumber), this.emit("data", a, d), M.appendData(a, d), this._emitLog({
            type: "RX",
            hex: x(g),
            parsed: d,
            serialNumber: d.serialNumber,
            message: `Parsed ${l} bytes sensor data`,
            timestamp: Date.now()
          }, a), this.rxBuffer = this.rxBuffer.slice(f), this._updateResponseStatus(a)) : (this._emitLog({
            type: "ERROR",
            message: `Invalid frame or CRC mismatch (Len: ${f})`,
            hex: x(g),
            timestamp: Date.now()
          }, a), this.rxBuffer = this.rxBuffer.slice(1));
        } else break;
      } else
        this.rxBuffer = this.rxBuffer.slice(1);
    }
    this.rxBuffer.length > 500 && (this.rxBuffer = this.rxBuffer.slice(-100));
  }
  _updateResponseStatus(e) {
    this.lastRxTime.set(e, Date.now()), this.internalHasResponse.get(e) || (this.internalHasResponse.set(e, !0), this._emitStatusFor(e));
  }
  _sendAndWaitAck(e, n) {
    return new Promise((r) => {
      if (!this.port || !this.port.isOpen) {
        r(!1);
        return;
      }
      this._stopPolling();
      const i = [], c = setTimeout(() => {
        a(), this._startPolling(), r(!1);
      }, 3e3), o = (l) => {
        i.push(l);
        const f = Buffer.concat(i);
        if (f.length >= 8) {
          const g = Z(f.slice(0, 8));
          a(), this._startPolling(), r(g);
        }
      }, a = () => {
        var l;
        clearTimeout(c), (l = this.port) == null || l.off("data", o);
      };
      this.port.on("data", o), this.port.write(e), this._emitLog({
        type: "TX",
        hex: x(e),
        timestamp: Date.now()
      }, n);
    });
  }
}
const U = X(import.meta.url), $ = p.dirname(q(import.meta.url));
process.env.APP_ROOT = p.join($, "..");
const b = process.env.VITE_DEV_SERVER_URL, pe = p.join(process.env.APP_ROOT, "dist-electron"), j = p.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = b ? p.join(process.env.APP_ROOT, "public") : j;
let h;
const R = /* @__PURE__ */ new Map();
function se(s) {
  if (!R.has(s)) {
    const t = new I(s);
    t.on("data", (e, n) => h == null ? void 0 : h.webContents.send("serial:data", e, n)), t.on("log", (e, n) => h == null ? void 0 : h.webContents.send("serial:log", e, n)), t.on("status", (e) => h == null ? void 0 : h.webContents.send("serial:status", e.portId, e)), R.set(s, t);
  }
  return R.get(s);
}
function F(s) {
  for (const t of R.values())
    if (t.getConfigs().some((e) => e.id === s))
      return t;
}
const A = p.join(P.getPath("userData"), "config.json");
function ne() {
  try {
    const s = U("node:fs");
    if (s.existsSync(A))
      return JSON.parse(s.readFileSync(A, "utf-8"));
  } catch {
  }
  return {
    connections: [],
    simulationMode: !1,
    alertThreshold: 0
  };
}
function re(s) {
  try {
    U("node:fs").writeFileSync(A, JSON.stringify(s, null, 2), "utf-8");
  } catch (t) {
    console.error("saveConfig error", t);
  }
}
function V() {
  const s = new E({
    width: 400,
    height: 300,
    transparent: !0,
    frame: !1,
    alwaysOnTop: !0,
    resizable: !1,
    icon: p.join(process.env.VITE_PUBLIC, "hic-logo.png")
  });
  s.loadFile(p.join(process.env.VITE_PUBLIC, "splash.html")), h = new E({
    title: "HICector",
    width: 1400,
    height: 900,
    minWidth: 1e3,
    minHeight: 700,
    show: !1,
    // Hide main window initially
    icon: p.join(process.env.VITE_PUBLIC, "hic-logo.png"),
    backgroundColor: "#0b0b18",
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#0b0b18",
      symbolColor: "#e2e8f0",
      height: 32
    },
    webPreferences: {
      preload: p.join($, "preload.mjs"),
      nodeIntegration: !1,
      contextIsolation: !0
    }
  }), h.setMenu(null);
  let t = !1;
  const e = Date.now(), n = () => {
    if (t) return;
    const r = Date.now() - e, i = Math.max(0, 3e3 - r);
    setTimeout(() => {
      t || (t = !0, s.isDestroyed() || s.destroy(), h == null || h.show());
    }, i);
  };
  h.once("ready-to-show", n), b ? h.loadURL(b) : h.loadFile(p.join(j, "index.html"));
}
m.handle("serial:listPorts", async () => await I.listPorts());
m.handle("serial:connect", async (s, t) => {
  try {
    return await se(t.path).connect(t), { ok: !0 };
  } catch (e) {
    return { ok: !1, error: e instanceof Error ? e.message : String(e) };
  }
});
m.handle("serial:disconnect", async (s, t) => {
  try {
    const e = F(t);
    return e && (await e.disconnect(t), e.getConfigs().length === 0 && R.delete(e.getPortPath())), { ok: !0 };
  } catch (e) {
    return { ok: !1, error: e instanceof Error ? e.message : String(e) };
  }
});
m.handle("serial:disconnectAll", async () => {
  try {
    for (const s of R.values())
      await s.disconnectAll();
    return R.clear(), { ok: !0 };
  } catch (s) {
    return { ok: !1, error: s instanceof Error ? s.message : String(s) };
  }
});
m.handle("serial:getConnectedPorts", () => {
  const s = [];
  for (const t of R.values())
    t.isConnected() && t.getConfigs().forEach((e) => s.push(e.id));
  return s;
});
m.handle("device:setAddress", async (s, t, e) => {
  const n = F(t);
  return n ? { ok: await n.setDeviceAddress(t, e) } : { ok: !1 };
});
m.handle("device:setBaudrate", async (s, t, e) => {
  const n = F(t);
  return n ? { ok: await n.setDeviceBaudrate(t, e) } : { ok: !1 };
});
m.handle("config:load", () => ne());
m.handle("csv:readData", async (s, t, e, n) => await M.readHistoricalData(t, e, n));
m.handle("config:save", (s, t) => (re(t), { ok: !0 }));
m.handle("config:baudrates", () => K);
P.on("window-all-closed", async () => {
  if (process.platform !== "darwin") {
    for (const s of R.values())
      await s.disconnectAll().catch(() => {
      });
    P.quit(), h = null;
  }
});
P.on("activate", () => {
  E.getAllWindows().length === 0 && V();
});
P.whenReady().then(V);
export {
  pe as MAIN_DIST,
  j as RENDERER_DIST,
  b as VITE_DEV_SERVER_URL
};
