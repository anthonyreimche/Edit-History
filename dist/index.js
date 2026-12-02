//#region src/rt.ts
var e, t;
function n(n) {
	t = n, e = n.react;
}
//#endregion
//#region src/same-look.ts
function r(e) {
	let t = /* @__PURE__ */ new Set();
	for (let n of Object.values(e)) {
		let e = (n.passes ?? []).flatMap((e) => e.uniforms ?? []);
		for (let r of [...n.uniforms, ...e]) r.computed === !0 && t.add(`${n.id}.${r.key}`);
	}
	return t;
}
function i(e, t, n = /* @__PURE__ */ new Set()) {
	return o(e.params, t.params) && o(a(e.paramBag, n), a(t.paramBag, n));
}
function a(e = {}, t) {
	return t.size === 0 ? e : Object.fromEntries(Object.entries(e).filter(([e]) => !t.has(e)));
}
function o(e, t) {
	return Object.is(e, t) ? !0 : typeof e != "object" || typeof t != "object" || e === null || t === null ? !1 : Array.isArray(e) || Array.isArray(t) ? Array.isArray(e) && Array.isArray(t) && s(e, t, o) : l(e) || l(t) ? l(e) && l(t) && Object.getPrototypeOf(e) === Object.getPrototypeOf(t) && s(e, t, Object.is) : u(e) && u(t) && c(e, t);
}
function s(e, t, n) {
	if (e.length !== t.length) return !1;
	for (let r = 0; r < e.length; r++) if (!n(e[r], t[r])) return !1;
	return !0;
}
function c(e, t) {
	let n = 0;
	for (let r of Object.keys(e)) if (e[r] !== void 0) {
		if (!Object.hasOwn(t, r) || !o(e[r], t[r])) return !1;
		n++;
	}
	return n === Object.keys(t).filter((e) => t[e] !== void 0).length;
}
function l(e) {
	return ArrayBuffer.isView(e) && !(e instanceof DataView);
}
function u(e) {
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
}
//#endregion
//#region src/EditActionsPanel.tsx
var d = 6, f = {
	row: {
		gap: d,
		align: "stretch"
	},
	button: {
		flex: 1,
		minWidth: 0,
		whiteSpace: "nowrap"
	}
}, p = {
	row: {
		gap: d,
		align: "stretch",
		style: { flexDirection: "column" }
	},
	button: { whiteSpace: "nowrap" }
}, m = "Reset";
function h(e, t) {
	return t === 0 || e.label === m && !e.source && !e.local;
}
function g(e, t) {
	let n = e.history[e.historyIndex];
	if (!n) return !1;
	let r = {
		params: e.params,
		paramBag: e.paramBag
	};
	return e.history.some((e, a) => h(e, a) && i(r, e, t) && i(n, e, t));
}
function _() {
	let { Button: n, Stack: i, Row: a } = t.ui, o = t.stores.useDevelopStore, s = o((e) => e.reset), c = o((e) => e.undo), l = o((e) => e.redo), u = o((e) => e.historyIndex), d = o((e) => e.history.length), m = t.registry.use((e) => e.processingStages), h = e.useMemo(() => r(m), [m]), _ = o((e) => g(e, h)), y = t.develop.useOlderProcessing(), b = e.useRef([[], []]), x = {
		...v(b) ? p : f,
		label: (t, n, r) => /* @__PURE__ */ e.createElement("span", { ref: (e) => {
			b.current[t][n] = e;
		} }, r)
	}, C = u > 0, w = u < d - 1, T = u >= 0 && (!_ || y);
	return /* @__PURE__ */ e.createElement(i, {
		gap: 8,
		style: { padding: "0.75rem" }
	}, /* @__PURE__ */ e.createElement(a, x.row, /* @__PURE__ */ e.createElement(n, {
		size: "sm",
		style: x.button,
		onClick: c,
		disabled: !C,
		title: "Undo"
	}, x.label(0, 0, "↩\xA0Undo")), /* @__PURE__ */ e.createElement(n, {
		size: "sm",
		style: x.button,
		onClick: l,
		disabled: !w,
		title: "Redo"
	}, x.label(0, 1, "↪\xA0Redo")), /* @__PURE__ */ e.createElement(n, {
		size: "sm",
		style: x.button,
		onClick: s,
		disabled: !T,
		title: "Reset all edits"
	}, x.label(0, 2, "Reset"))), /* @__PURE__ */ e.createElement(S, { layout: x }));
}
function v(t) {
	let [n, r] = e.useState(!1);
	return e.useLayoutEffect(() => {
		let e = () => {
			let e = t.current.map(y);
			e.includes(null) || r(e.includes(!1));
		};
		if (e(), typeof ResizeObserver > "u") return;
		let n = new ResizeObserver(e);
		for (let e of t.current.flat()) {
			if (!e) continue;
			n.observe(e);
			let t = e.parentElement?.parentElement;
			t && n.observe(t);
		}
		return () => n.disconnect();
	}, [t]), n;
}
function y(e) {
	let t = e[0]?.parentElement?.parentElement?.getBoundingClientRect().width ?? 0;
	if (t === 0) return null;
	let n = d * (e.length - 1), r = (t - n) / e.length, i = n;
	for (let t of e) {
		let e = t?.parentElement;
		if (!t || !e) return null;
		let n = getComputedStyle(e), a = t.getBoundingClientRect().width + b(n.borderLeftWidth) + b(n.borderRightWidth);
		if (a > r) return !1;
		i += a + b(n.paddingLeft) + b(n.paddingRight);
	}
	return i <= t;
}
var b = (e) => parseFloat(e) || 0, x = {
	undo: "Undo the last change of the extension edited last, keeping every other tool's edits",
	redo: "Redo the last change Local undo took back, keeping every other tool's edits"
};
function S({ layout: n }) {
	let { Button: r, Row: i } = t.ui, a = t.stores.useDevelopStore((e) => e.localUndo), o = t.stores.useDevelopStore((e) => e.localRedo), s = t.develop.useLocalHistory(t.develop.useChosenHistorySource()), c = s?.steps[s.cursor], l = s?.steps[s.cursor + 1];
	return /* @__PURE__ */ e.createElement(i, n.row, /* @__PURE__ */ e.createElement(r, {
		size: "sm",
		style: n.button,
		onClick: () => s && void a(s.source),
		disabled: !c,
		title: C(s, c && `Undo ${c.label}`, "undo")
	}, n.label(1, 0, "↩\xA0Local undo")), /* @__PURE__ */ e.createElement(r, {
		size: "sm",
		style: n.button,
		onClick: () => s && void o(s.source),
		disabled: !l,
		title: C(s, l && `Redo ${l.label}`, "redo")
	}, n.label(1, 1, "↪\xA0Local redo")));
}
function C(e, t, n) {
	return e ? t ? `${t} in ${e.name} only` : `Nothing of ${e.name}'s to ${n}` : x[n];
}
//#endregion
//#region src/index.tsx
var w = "core.edit";
function T(e) {
	n(e), e.registerPanel({
		id: w,
		title: "Edit",
		component: _,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 0,
			width: 280,
			height: 108
		},
		modules: ["develop"],
		onReset: () => void e.stores.useDevelopStore.getState().reset()
	});
}
//#endregion
export { w as PANEL_ID, T as activate };

//# sourceMappingURL=index.js.map