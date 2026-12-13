/* Project 1: interactive sales performance dashboard. Data: window.SALES_DATA */
(function () {
	var D = window.SALES_DATA, Dash = window.Dash;
	if (!D || !window.Chart || !document.getElementById('sales-dash')) return;

	var F = { order: 0, year: 1, month: 2, pl: 3, country: 4, sales: 5, customer: 6 };
	var YEARS = [2003, 2004, 2005];
	var YEAR_COLOR = { 2003: Dash.color.s1, 2004: Dash.color.s2, 2005: Dash.color.s3 };
	var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	var rows = D.rows;
	var grandTotal = rows.reduce(function (s, r) { return s + r[F.sales]; }, 0);
	var allCustomers = D.customers.length;

	var state = { year: 'all', pl: -1, country: -1 };

	function filtered(except) {
		return rows.filter(function (r) {
			if (except !== 'year' && state.year !== 'all' && r[F.year] !== state.year) return false;
			if (except !== 'pl' && state.pl > -1 && r[F.pl] !== state.pl) return false;
			if (except !== 'country' && state.country > -1 && r[F.country] !== state.country) return false;
			return true;
		});
	}
	function sumBy(list, key, n) {
		var out = new Array(n).fill(0);
		list.forEach(function (r) { out[r[key]] += r[F.sales]; });
		return out;
	}

	/* ---------- controls ---------- */
	var yearBox = document.getElementById('f-year');
	[['all', 'All years']].concat(YEARS.map(function (y) { return [y, y === 2005 ? '2005 (Jan–May)' : String(y)]; }))
		.forEach(function (opt) {
			var b = document.createElement('button');
			b.type = 'button'; b.className = 'chip'; b.dataset.year = opt[0];
			b.innerHTML = (opt[0] === 'all' ? '' : '<span class="swatch" style="background:' + YEAR_COLOR[opt[0]] + '"></span>') + opt[1];
			b.addEventListener('click', function () { state.year = opt[0]; update(); });
			yearBox.appendChild(b);
		});

	var plSel = document.getElementById('f-pl');
	plSel.innerHTML = '<option value="-1">All product lines</option>' +
		D.productLines.map(function (p, i) { return '<option value="' + i + '">' + Dash.esc(p) + '</option>'; }).join('');
	plSel.addEventListener('change', function () { state.pl = +plSel.value; update(); });

	var cSel = document.getElementById('f-country');
	var byName = D.countries.map(function (c, i) { return [c, i]; }).sort(function (a, b) { return a[0].localeCompare(b[0]); });
	cSel.innerHTML = '<option value="-1">All countries</option>' +
		byName.map(function (c) { return '<option value="' + c[1] + '">' + Dash.esc(c[0]) + '</option>'; }).join('');
	cSel.addEventListener('change', function () { state.country = +cSel.value; update(); });

	document.getElementById('f-reset').addEventListener('click', function () {
		state = { year: 'all', pl: -1, country: -1 }; update();
	});

	/* ---------- hover guide line for the trend chart ---------- */
	var guide = {
		id: 'guide',
		afterDatasetsDraw: function (chart) {
			var a = chart.tooltip && chart.tooltip.getActiveElements();
			if (!a || !a.length) return;
			var x = a[0].element.x, ctx = chart.ctx, area = chart.chartArea;
			ctx.save(); ctx.strokeStyle = 'rgba(212,212,255,0.25)'; ctx.lineWidth = 1;
			ctx.beginPath(); ctx.moveTo(x, area.top); ctx.lineTo(x, area.bottom); ctx.stroke(); ctx.restore();
		}
	};

	/* ---------- charts ---------- */
	var moneyTick = function (v) { return Dash.money(v, true); };

	var trend = new Chart(document.getElementById('c-trend'), {
		type: 'line',
		data: { labels: MONTHS, datasets: [] },
		options: {
			interaction: { mode: 'index', intersect: false },
			scales: {
				x: Dash.axis({ grid: { display: false } }),
				y: Dash.axis({ beginAtZero: true, ticks: { color: Dash.color.ink3, padding: 8, callback: moneyTick, maxTicksLimit: 6 } })
			},
			plugins: {
				tooltip: {
					callbacks: {
						label: function (c) { return ' ' + c.dataset.label + ': ' + (c.raw == null ? 'no data' : Dash.money(c.raw)); }
					}
				}
			}
		},
		plugins: [guide]
	});

	function barOptions(onPick, labelsRef) {
		return {
			indexAxis: 'y',
			scales: {
				x: Dash.axis({ beginAtZero: true, ticks: { color: Dash.color.ink3, padding: 6, callback: moneyTick, maxTicksLimit: 5 } }),
				y: Dash.axis({ grid: { display: false }, ticks: { color: Dash.color.ink2, padding: 6 } })
			},
			onClick: function (evt, els) { if (els.length) onPick(labelsRef()[els[0].index]); },
			onHover: function (evt, els) { evt.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
			plugins: {
				tooltip: {
					callbacks: {
						label: function (c) {
							var total = c.dataset.data.reduce(function (s, x) { return s + x; }, 0);
							return ' ' + Dash.money(c.raw) + '  (' + Dash.pct(c.raw / (c.dataset.total || total)) + ' of filtered revenue)';
						},
						footer: function () { return 'Click to filter'; }
					},
					footerColor: Dash.color.ink3, footerFont: { weight: '400', size: 12 }
				}
			}
		};
	}
	function barDataset(values, selectedFlags, total) {
		return {
			data: values, total: total,
			backgroundColor: selectedFlags.map(function (on) { return on ? Dash.color.s1 : Dash.color.muted; }),
			hoverBackgroundColor: selectedFlags.map(function (on) { return on ? '#5598e7' : 'rgba(212,212,255,0.35)'; }),
			borderRadius: 4, borderSkipped: 'start', maxBarThickness: 22, categoryPercentage: 0.78, barPercentage: 0.9
		};
	}

	var plIdx = [];
	var plChart = new Chart(document.getElementById('c-pl'), {
		type: 'bar', data: { labels: [], datasets: [] },
		options: barOptions(function (i) { state.pl = state.pl === i ? -1 : i; update(); }, function () { return plIdx; })
	});
	var cIdx = [];
	var cChart = new Chart(document.getElementById('c-country'), {
		type: 'bar', data: { labels: [], datasets: [] },
		options: barOptions(function (i) { state.country = state.country === i ? -1 : i; update(); }, function () { return cIdx; })
	});

	/* ---------- render ---------- */
	function update() {
		// controls reflect state
		yearBox.querySelectorAll('.chip').forEach(function (b) {
			var y = b.dataset.year === 'all' ? 'all' : +b.dataset.year;
			b.setAttribute('aria-pressed', y === state.year ? 'true' : 'false');
		});
		plSel.value = String(state.pl);
		cSel.value = String(state.country);

		var cur = filtered();
		var rev = cur.reduce(function (s, r) { return s + r[F.sales]; }, 0);
		var orders = new Set(cur.map(function (r) { return r[F.order]; })).size;
		var custs = new Set(cur.map(function (r) { return r[F.customer]; })).size;

		// summary line
		var parts = [
			state.year === 'all' ? 'all years' : String(state.year),
			state.pl > -1 ? D.productLines[state.pl] : 'all product lines',
			state.country > -1 ? D.countries[state.country] : 'all countries'
		];
		document.getElementById('dash-active').innerHTML = 'Showing <strong>' + parts.map(Dash.esc).join('</strong> · <strong>') + '</strong>';

		// KPIs
		document.getElementById('k-rev').textContent = Dash.money(rev, true);
		var unfiltered = state.year === 'all' && state.pl < 0 && state.country < 0;
		document.getElementById('k-rev-sub').textContent = unfiltered ? 'Jan 2003 – May 2005' : Dash.pct(rev / grandTotal) + ' of all sales';
		document.getElementById('k-orders').textContent = Dash.int(orders);
		document.getElementById('k-orders-sub').textContent = Dash.int(cur.length) + ' order lines';
		document.getElementById('k-aov').textContent = orders ? Dash.money(rev / orders, true) : '–';
		document.getElementById('k-aov-sub').textContent = 'revenue ÷ orders';
		document.getElementById('k-cust').textContent = Dash.int(custs);
		document.getElementById('k-cust-sub').textContent = 'of ' + allCustomers + ' customers';

		// trend: one line per visible year
		var base = filtered('year');
		var years = state.year === 'all' ? YEARS : [state.year];
		var series = {};
		years.forEach(function (y) { series[y] = new Array(12).fill(null); });
		base.forEach(function (r) {
			if (!series[r[F.year]]) return;
			var m = r[F.month] - 1;
			series[r[F.year]][m] = (series[r[F.year]][m] || 0) + r[F.sales];
		});
		// months with no rows in a year that has data elsewhere: 0, except after May 2005 (not in dataset)
		years.forEach(function (y) {
			for (var m = 0; m < 12; m++) if (series[y][m] == null && !(y === 2005 && m > 4)) series[y][m] = 0;
		});
		trend.data.datasets = years.map(function (y) {
			return {
				label: String(y), data: series[y],
				borderColor: YEAR_COLOR[y], backgroundColor: YEAR_COLOR[y],
				borderWidth: 2, cubicInterpolationMode: 'monotone', pointRadius: 3, pointHoverRadius: 5,
				pointBorderColor: Dash.color.panel, pointBorderWidth: 1.5, spanGaps: false
			};
		});
		trend.update();
		document.getElementById('trend-legend').innerHTML = years.map(function (y) {
			var t = series[y].reduce(function (s, x) { return s + (x || 0); }, 0);
			return '<li><span class="line" style="background:' + YEAR_COLOR[y] + '"></span>' + y +
				(y === 2005 ? ' (Jan–May)' : '') + ' · ' + Dash.money(t, true) + '</li>';
		}).join('');
		Dash.table(document.getElementById('t-trend'), ['Month'].concat(years.map(String)),
			MONTHS.map(function (m, i) { return [m].concat(years.map(function (y) { return series[y][i] == null ? '–' : Dash.money(series[y][i]); })); }),
			years.map(function (_, i) { return i + 1; }));

		// product lines (cross-filtered by everything except product line)
		var plSums = sumBy(filtered('pl'), F.pl, D.productLines.length);
		plIdx = plSums.map(function (v, i) { return i; }).sort(function (a, b) { return plSums[b] - plSums[a]; });
		var plTotal = plSums.reduce(function (s, x) { return s + x; }, 0);
		plChart.data.labels = plIdx.map(function (i) { return D.productLines[i]; });
		plChart.data.datasets = [barDataset(plIdx.map(function (i) { return plSums[i]; }),
			plIdx.map(function (i) { return state.pl < 0 || state.pl === i; }), plTotal)];
		plChart.update();
		Dash.table(document.getElementById('t-pl'), ['Product line', 'Revenue', 'Share'],
			plIdx.map(function (i) { return [D.productLines[i], Dash.money(plSums[i]), plTotal ? Dash.pct(plSums[i] / plTotal) : '–']; }), [1, 2]);

		// countries: top 10 (plus the selected one if it falls outside)
		var cSums = sumBy(filtered('country'), F.country, D.countries.length);
		var ranked = cSums.map(function (v, i) { return i; }).filter(function (i) { return cSums[i] > 0; })
			.sort(function (a, b) { return cSums[b] - cSums[a]; });
		var cTotal = cSums.reduce(function (s, x) { return s + x; }, 0);
		cIdx = ranked.slice(0, 10);
		if (state.country > -1 && cIdx.indexOf(state.country) < 0) cIdx.push(state.country);
		cChart.data.labels = cIdx.map(function (i) { return D.countries[i]; });
		cChart.data.datasets = [barDataset(cIdx.map(function (i) { return cSums[i]; }),
			cIdx.map(function (i) { return state.country < 0 || state.country === i; }), cTotal)];
		cChart.update();
		Dash.table(document.getElementById('t-country'), ['Rank', 'Country', 'Revenue', 'Share'],
			ranked.map(function (i, k) { return [k + 1, D.countries[i], Dash.money(cSums[i]), cTotal ? Dash.pct(cSums[i] / cTotal) : '–']; }), [0, 2, 3]);
	}

	Dash.bindTableToggles(document.getElementById('sales-dash'));
	update();
})();
