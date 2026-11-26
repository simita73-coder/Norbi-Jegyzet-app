// Norbi-Jegyzet – a natív plugin (JgNative) vékony burkolója
import { registerPlugin, Capacitor } from '@capacitor/core';

export const N = registerPlugin('JgNative');
export const isNative = () => Capacitor.isNativePlatform();
export const fileSrc = path => Capacitor.convertFileSrc('file://' + path);

export async function q(sql, params = []) { return (await N.query({ sql, params })).rows; }
export async function qOne(sql, params = []) { const r = await q(sql, params); return r.length ? r[0] : null; }
export async function qVal(sql, params = []) { const r = await qOne(sql, params); return r ? r[0] : null; }
export async function run(sql, params = []) { return N.run({ sql, params }); }
export async function batch(ops) { return ops.length ? N.batch({ ops }) : { results: [] }; }
export async function exec(sql) { return N.exec({ sql }); }
