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
	let { Button: n, Stack: i, Row: a } = t.ui, o = t.stores.useDevelopStore, s = o((e) => e.reset), c = o((e) => e.undo), l = o((e) => e.redo), u = o((e) => e.historyIndex), d = o((e) => e.history.length), m = t.registry.use((e) => e.processingStages), h = e.useMemo(() => r(m), [m]), _ = o((e) => g(e, h)), y = t.develop.useOlderProcessing(), b = t.i18n.useT(), x = e.useRef([[], []]), S = {
		...v(x) ? p : f,
		label: (t, n, r) => /* @__PURE__ */ e.createElement("span", { ref: (e) => {
			x.current[t][n] = e;
		} }, r)
	}, C = u > 0, T = u < d - 1, E = u >= 0 && (!_ || y);
	return /* @__PURE__ */ e.createElement(i, {
		gap: 8,
		style: { padding: "0.75rem" }
	}, /* @__PURE__ */ e.createElement(a, S.row, /* @__PURE__ */ e.createElement(n, {
		size: "sm",
		style: S.button,
		onClick: c,
		disabled: !C,
		title: b("Undo")
	}, S.label(0, 0, `↩\u00a0${b("Undo")}`)), /* @__PURE__ */ e.createElement(n, {
		size: "sm",
		style: S.button,
		onClick: l,
		disabled: !T,
		title: b("Redo")
	}, S.label(0, 1, `↪\u00a0${b("Redo")}`)), /* @__PURE__ */ e.createElement(n, {
		size: "sm",
		style: S.button,
		onClick: s,
		disabled: !E,
		title: b("Reset all edits")
	}, S.label(0, 2, b("Reset")))), /* @__PURE__ */ e.createElement(w, { layout: S }));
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
}, S = {
	undo: "Undo {step} in {extension} only",
	redo: "Redo {step} in {extension} only"
}, C = {
	undo: "Nothing to undo in {extension}",
	redo: "Nothing to redo in {extension}"
};
function w({ layout: n }) {
	let { Button: r, Row: i } = t.ui, a = t.stores.useDevelopStore((e) => e.localUndo), o = t.stores.useDevelopStore((e) => e.localRedo), s = t.develop.useLocalHistory(t.develop.useChosenHistorySource()), c = t.i18n.useT(), l = s?.steps[s.cursor], u = s?.steps[s.cursor + 1];
	return /* @__PURE__ */ e.createElement(i, n.row, /* @__PURE__ */ e.createElement(r, {
		size: "sm",
		style: n.button,
		onClick: () => s && void a(s.source),
		disabled: !l,
		title: T(c, s, l?.label, "undo")
	}, n.label(1, 0, `↩\u00a0${c("Local undo")}`)), /* @__PURE__ */ e.createElement(r, {
		size: "sm",
		style: n.button,
		onClick: () => s && void o(s.source),
		disabled: !u,
		title: T(c, s, u?.label, "redo")
	}, n.label(1, 1, `↪\u00a0${c("Local redo")}`)));
}
function T(e, t, n, r) {
	if (!t) return e(x[r]);
	let i = t.name;
	return n ? e(S[r], {
		step: n,
		extension: i
	}) : e(C[r], { extension: i });
}
//#endregion
//#region src/index.tsx
var E = "core.edit";
function D(e) {
	n(e), e.registerPanel({
		id: E,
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
export { E as PANEL_ID, D as activate };

//# sourceMappingURL=index.js.map