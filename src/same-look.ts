// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Whether two looks are the same edit, by the rules core commits by: core adds
// no step for a look its current step already holds. Core's own comparison
// isn't offered to extensions, so this follows it: plain objects, arrays and
// typed arrays compare by content, a key set to undefined counts as absent,
// any other object matches only itself, so a value this can't see into never
// hides a real change, and the values stages declare `computed` never count.

import type { DevelopParams, EditSnapshot, RegistryState } from "./safelight";

export interface Look {
  params: DevelopParams;
  paramBag?: EditSnapshot["paramBag"];
}

/** The bag keys of the uniforms stages declare `computed`, inline and in their
 *  passes: the set core's registry builds, which it doesn't offer extensions. */
export function computedKeys(stages: RegistryState["processingStages"]): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const stage of Object.values(stages)) {
    const passUniforms = (stage.passes ?? []).flatMap((pass) => pass.uniforms ?? []);
    for (const uniform of [...stage.uniforms, ...passUniforms]) {
      if (uniform.computed === true) keys.add(`${stage.id}.${uniform.key}`);
    }
  }
  return keys;
}

export function sameLook(a: Look, b: Look, computed: ReadonlySet<string> = new Set()): boolean {
  return same(a.params, b.params) && same(edits(a.paramBag, computed), edits(b.paramBag, computed));
}

function edits(bag: Look["paramBag"] = {}, computed: ReadonlySet<string>): Readonly<Record<string, unknown>> {
  if (computed.size === 0) return bag;
  return Object.fromEntries(Object.entries(bag).filter(([key]) => !computed.has(key)));
}

function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && sameItems(a, b, same);
  }
  if (isTypedArray(a) || isTypedArray(b)) {
    return (
      isTypedArray(a) &&
      isTypedArray(b) &&
      Object.getPrototypeOf(a) === Object.getPrototypeOf(b) &&
      sameItems(a, b, Object.is)
    );
  }
  return isPlainObject(a) && isPlainObject(b) && sameRecord(a, b);
}

function sameItems(a: ArrayLike<unknown>, b: ArrayLike<unknown>, equal: (x: unknown, y: unknown) => boolean): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!equal(a[i], b[i])) return false;
  return true;
}

function sameRecord(a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>): boolean {
  let defined = 0;
  for (const key of Object.keys(a)) {
    if (a[key] === undefined) continue;
    if (!Object.hasOwn(b, key) || !same(a[key], b[key])) return false;
    defined++;
  }
  return defined === Object.keys(b).filter((key) => b[key] !== undefined).length;
}

function isTypedArray(value: object): value is ArrayLike<unknown> {
  return ArrayBuffer.isView(value) && !(value instanceof DataView);
}

function isPlainObject(value: object): value is Readonly<Record<string, unknown>> {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
