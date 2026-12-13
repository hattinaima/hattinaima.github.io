/* Project 2: interactive RFM customer segmentation dashboard. Data: window.RFM_DATA */
(function () {
	var data = window.RFM_DATA, Dash = window.Dash;
	if (!data || !window.Chart || !document.getElementById('rfm-dash')) return;

	var css = getComputedStyle(document.documentElement);
	var SEGS = [
		{ key: 'Champion', label: 'Champions', color: css.getPropertyValue('--seg-champion').trim() || '#3987e5', shape: 'circle',
			blurb: 'Bought recently, often, and spend the most' },
		{ key: 'Loyal', label: 'Loyal', color: css.getPropertyValue('--seg-loyal').trim() || '#199e70', shape: 'triangle',
			blurb: 'Steady repeat buyers in the mid-tier' },
		{ key: 'At Risk', label: 'At Risk', color: css.getPropertyValue('--seg-atrisk').trim() || '#c98500', shape: 'rect',
			blurb: 'Used to buy, going quiet' },
		{ key: 'Lost', label: 'Lost', color: css.getPropertyValue('--seg-lost').trim() || '#d55181', shape: 'rectRot',
			blurb: 'No order in about a year' }
	];
	var SEG = {}; SEGS.forEach(function (s) { SEG[s.key] = s; });
	var SHAPE_SVG = {
		circle: '<circle cx="8" cy="8" r="6"/>',
		triangle: '<polygon points="8,1.5 14.5,14 1.5,14"/>',
		rect: '<rect x="2" y="2" width="12" height="12"/>',
		rectRot: '<polygon points="8,1 15,8 8,15 1,8"/>'
	};
	function shapeIcon(s) {
		return '<svg class="shape" viewBox="0 0 16 16" aria-hidden="true" fill="' + s.color + '">' + SHAPE_SVG[s.shape] + '</svg>';
	}

	var state = { seg: null, q: '', sortKey: 'monetary', sortDir: -1 };
	var total = data.length;

	function stats(list) {
		var n = list.length;
		var sum = function (k) { return list.reduce(function (s, c) { return s + c[k]; }, 0); };
		return { n: n, spend: n ? sum('monetary') / n : 0, recency: n ? sum('recency') / n : 0, freq: n ? sum('frequency') / n : 0, revenue: sum('monetary') };
	}
	var bySeg = {};
	SEGS.forEach(function (s) { bySeg[s.key] = stats(data.filter(function (c) { return c.segment === s.key; })); });
	var allRevenue = data.reduce(function (s, c) { return s + c.monetary; }, 0);

	/* ---------- segment cards ---------- */
	var cardsBox = document.getElementById('seg-cards');
	cardsBox.innerHTML = SEGS.map(function (s) {
		var st = bySeg[s.key];
		return '<button type="button" class="seg-card" data-seg="' + Dash.esc(s.key) + '" aria-pressed="false" style="--c:' + s.color + '">' +
			'<span class="name">' + shapeIcon(s) + Dash.esc(s.label) + '</span>' +
			'<span class="count">' + st.n + '<small>' + Dash.pct(st.n / total) + ' of customers</small></span>' +
			'<span class="meta">' + Dash.money(st.spend, true) + ' avg. spend · ' + Math.round(st.recency) + ' days since last order</span>' +
			'<span class="meta">' + Dash.esc(s.blurb) + '</span>' +
			'</button>';
	}).join('');
	cardsBox.querySelectorAll('.seg-card').forEach(function (btn) {
		btn.addEventListener('click', function () {
			state.seg = state.seg === btn.dataset.seg ? null : btn.dataset.seg;
			update();
		});
	});

	document.getElementById('scatter-legend').innerHTML = SEGS.map(function (s) {
		return '<li>' + shapeIcon(s) + Dash.esc(s.label) + '</li>';
	}).join('');

	/* ---------- scatter ---------- */
	function radius(freq) { return 3.5 + Math.sqrt(freq) * 1.6; }
	var scatter = new Chart(document.getElementById('c-scatter'), {
		type: 'bubble',
		data: {
			datasets: SEGS.map(function (s) {
				return {
					label: s.label, segKey: s.key, pointStyle: s.shape,
					data: data.filter(function (c) { return c.segment === s.key; }).map(function (c) {
						return { x: c.recency, y: c.monetary, r: radius(c.frequency), c: c };
					}),
					borderColor: Dash.color.panel, borderWidth: 1.5, hoverBorderWidth: 2, hoverBorderColor: '#ffffff'
				};
			})
		},
		options: {
			interaction: { mode: 'nearest', intersect: true },
			scales: {
				x: Dash.axis({
					min: -12, max: 530,
					title: { display: true, text: 'Days since last order  →  less recent', color: Dash.color.ink3 },
					ticks: { color: Dash.color.ink3, padding: 6 },
					afterBuildTicks: function (ax) { ax.ticks = [0, 100, 200, 300, 400, 500].map(function (v) { return { value: v }; }); }
				}),
				y: Dash.axis({
					type: 'logarithmic', min: 8000, max: 1200000,
					title: { display: true, text: 'Total spend (log scale)', color: Dash.color.ink3 },
					ticks: {
						color: Dash.color.ink3, padding: 6,
						callback: function (v) { return [10000, 30000, 100000, 300000, 1000000].indexOf(v) > -1 ? Dash.money(v, true) : ''; }
					},
					afterBuildTicks: function (ax) { ax.ticks = [10000, 30000, 100000, 300000, 1000000].map(function (v) { return { value: v }; }); }
				})
			},
			plugins: {
				tooltip: {
					callbacks: {
						title: function (items) { return items[0].raw.c.name; },
						label: function (item) {
							var c = item.raw.c;
							return [
								' ' + SEG[c.segment].label,
								' Total spend: ' + Dash.money(c.monetary),
								' Orders: ' + c.frequency,
								' Days since last order: ' + c.recency,
								' R · F · M scores: ' + c.r + ' · ' + c.f + ' · ' + c.m
							];
						}
					}
				}
			}
		}
	});

	/* ---------- segment bar charts ---------- */
	function segBars(canvasId, valueKey, fmt) {
		return new Chart(document.getElementById(canvasId), {
			type: 'bar',
			data: { labels: SEGS.map(function (s) { return s.label; }), datasets: [{ data: SEGS.map(function (s) { return bySeg[s.key][valueKey]; }),
				borderRadius: 4, borderSkipped: 'start', maxBarThickness: 44 }] },
			options: {
				scales: {
					x: Dash.axis({ grid: { display: false }, ticks: { color: Dash.color.ink2, padding: 6 } }),
					y: Dash.axis({ beginAtZero: true, ticks: { color: Dash.color.ink3, padding: 6, maxTicksLimit: 5, callback: function (v) { return fmt(v, true); } } })
				},
				onClick: function (evt, els) { if (els.length) { var k = SEGS[els[0].index].key; state.seg = state.seg === k ? null : k; update(); } },
				onHover: function (evt, els) { evt.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
				plugins: { tooltip: { callbacks: { label: function (c) { return ' ' + fmt(c.raw); } } } }
			}
		});
	}
	var days = function (v) { return Math.round(v) + ' days'; };
	var spendChart = segBars('c-spend', 'spend', Dash.money);
	var recChart = segBars('c-recency', 'recency', days);
	Dash.table(document.getElementById('t-spend'), ['Segment', 'Customers', 'Avg. spend', 'Share of revenue'],
		SEGS.map(function (s) { var st = bySeg[s.key]; return [s.label, st.n, Dash.money(st.spend), Dash.pct(st.revenue / allRevenue)]; }), [1, 2, 3]);
	Dash.table(document.getElementById('t-recency'), ['Segment', 'Avg. days since last order', 'Avg. orders'],
		SEGS.map(function (s) { var st = bySeg[s.key]; return [s.label, Math.round(st.recency), st.freq.toFixed(1)]; }), [1, 2]);

	/* ---------- customer table ---------- */
	var tbody = document.querySelector('#cust-table tbody');
	var heads = document.querySelectorAll('#cust-table th');
	heads.forEach(function (th) {
		th.tabIndex = 0;
		var go = function () {
			var k = th.dataset.key;
			if (state.sortKey === k) state.sortDir *= -1;
			else { state.sortKey = k; state.sortDir = (k === 'name' || k === 'segment' || k === 'recency' || k === 'total') ? 1 : -1; }
			renderTable();
		};
		th.addEventListener('click', go);
		th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
	});
	document.getElementById('cust-search').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); renderTable(); });

	var segOrder = {}; SEGS.forEach(function (s, i) { segOrder[s.key] = i; });
	function renderTable() {
		var list = data.filter(function (c) {
			return (!state.seg || c.segment === state.seg) && (!state.q || c.name.toLowerCase().indexOf(state.q) > -1);
		});
		var k = state.sortKey, d = state.sortDir;
		list.sort(function (a, b) {
			var x = k === 'segment' ? segOrder[a.segment] : a[k], y = k === 'segment' ? segOrder[b.segment] : b[k];
			if (typeof x === 'string') return x.localeCompare(y) * d;
			return (x - y) * d || b.monetary - a.monetary;
		});
		tbody.innerHTML = list.map(function (c) {
			var s = SEG[c.segment];
			return '<tr><td>' + Dash.esc(c.name) + '</td>' +
				'<td><span class="seg-pill">' + shapeIcon(s) + Dash.esc(s.label) + '</span></td>' +
				'<td class="num">' + c.recency + '</td>' +
				'<td class="num">' + c.frequency + '</td>' +
				'<td class="num">' + Dash.money(c.monetary) + '</td>' +
				'<td class="num"><span class="score">' + c.r + '</span> <span class="score">' + c.f + '</span> <span class="score">' + c.m + '</span></td></tr>';
		}).join('') || '<tr><td colspan="6">No customers match.</td></tr>';
		heads.forEach(function (th) {
			if (th.dataset.key === k) th.setAttribute('aria-sort', d > 0 ? 'ascending' : 'descending');
			else th.removeAttribute('aria-sort');
		});
		document.getElementById('cust-count').textContent = list.length + ' of ' + total + ' customers';
	}

	/* ---------- render ---------- */
	function update() {
		cardsBox.classList.toggle('has-selection', !!state.seg);
		cardsBox.querySelectorAll('.seg-card').forEach(function (b) {
			b.setAttribute('aria-pressed', b.dataset.seg === state.seg ? 'true' : 'false');
		});
		var act = document.getElementById('rfm-active');
		if (state.seg) {
			var st = bySeg[state.seg];
			act.innerHTML = 'Focused on <strong>' + Dash.esc(SEG[state.seg].label) + '</strong>: ' + st.n + ' customers, ' +
				Dash.pct(st.revenue / allRevenue) + ' of total revenue. Click the card again to clear.';
		} else {
			act.innerHTML = 'Showing <strong>all 92 customers</strong>. Click a segment to focus on it.';
		}

		scatter.data.datasets.forEach(function (ds) {
			var s = SEG[ds.segKey], on = !state.seg || state.seg === s.key;
			ds.backgroundColor = on ? Dash.alpha(s.color, 0.85) : 'rgba(212,212,255,0.1)';
			ds.order = on ? 0 : 1;
		});
		scatter.update();

		[spendChart, recChart].forEach(function (ch) {
			ch.data.datasets[0].backgroundColor = SEGS.map(function (s) {
				return !state.seg || state.seg === s.key ? s.color : 'rgba(212,212,255,0.18)';
			});
			ch.update();
		});
		renderTable();
	}

	Dash.bindTableToggles(document.getElementById('rfm-dash'));
	update();
})();
