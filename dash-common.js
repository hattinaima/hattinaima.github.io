/* Shared helpers for the portfolio dashboards (Chart.js 4). */
(function () {
	var css = getComputedStyle(document.documentElement);
	function v(name) { return css.getPropertyValue(name).trim(); }

	var Dash = window.Dash = {
		color: {
			ink: v('--ink') || '#ffffff',
			ink2: v('--ink-2') || 'rgba(255,255,255,.72)',
			ink3: v('--ink-3') || 'rgba(255,255,255,.5)',
			grid: v('--grid') || 'rgba(212,212,255,.08)',
			panel: v('--panel') || '#2a2f4a',
			panel2: v('--panel-2') || '#2e3450',
			s1: v('--s1') || '#3987e5',
			s2: v('--s2') || '#d95926',
			s3: v('--s3') || '#199e70',
			muted: 'rgba(212,212,255,0.22)'
		},
		reducedMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
	};

	Dash.money = function (n, compact) {
		if (compact) {
			var abs = Math.abs(n);
			if (abs >= 1e6) return '$' + (n / 1e6).toFixed(abs >= 1e7 ? 1 : 2) + 'M';
			if (abs >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
			return '$' + Math.round(n);
		}
		return '$' + Math.round(n).toLocaleString('en-US');
	};
	Dash.int = function (n) { return Math.round(n).toLocaleString('en-US'); };
	Dash.pct = function (n) { return (n * 100).toFixed(n < 0.1 ? 1 : 0) + '%'; };
	Dash.esc = function (s) {
		return String(s).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	};
	Dash.alpha = function (hex, a) {
		var h = hex.replace('#', '');
		var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
		return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
	};

	/* Theme Chart.js once for the dark Forty palette. */
	if (window.Chart) {
		var C = window.Chart;
		C.defaults.color = Dash.color.ink3;
		C.defaults.font.family = '"Source Sans Pro", Helvetica, sans-serif';
		C.defaults.font.size = 13;
		C.defaults.borderColor = Dash.color.grid;
		C.defaults.maintainAspectRatio = false;
		C.defaults.animation.duration = Dash.reducedMotion ? 0 : 450;
		C.defaults.plugins.legend.display = false;
		var tt = C.defaults.plugins.tooltip;
		tt.backgroundColor = '#1b1f35';
		tt.borderColor = 'rgba(212,212,255,0.18)';
		tt.borderWidth = 1;
		tt.titleColor = '#ffffff';
		tt.bodyColor = 'rgba(255,255,255,0.85)';
		tt.titleFont = { weight: '600', size: 13 };
		tt.padding = 10;
		tt.cornerRadius = 4;
		tt.boxPadding = 4;
		tt.usePointStyle = true;
	}

	Dash.axis = function (extra) {
		var base = {
			grid: { color: Dash.color.grid, drawTicks: false },
			border: { display: false },
			ticks: { color: Dash.color.ink3, padding: 8 }
		};
		return Object.assign(base, extra || {});
	};

	/* "Show data table" toggles: each button controls the element in aria-controls. */
	Dash.bindTableToggles = function (root) {
		(root || document).querySelectorAll('.table-toggle').forEach(function (btn) {
			btn.addEventListener('click', function () {
				var el = document.getElementById(btn.getAttribute('aria-controls'));
				var open = el.hasAttribute('hidden');
				if (open) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
				btn.setAttribute('aria-expanded', open ? 'true' : 'false');
				btn.textContent = open ? 'Hide data table' : 'Show data table';
			});
		});
	};

	Dash.table = function (el, headers, rows, numericCols) {
		numericCols = numericCols || [];
		var h = '<table><thead><tr>' + headers.map(function (t, i) {
			return '<th' + (numericCols.indexOf(i) > -1 ? ' class="num"' : '') + '>' + Dash.esc(t) + '</th>';
		}).join('') + '</tr></thead><tbody>';
		h += rows.map(function (r) {
			return '<tr>' + r.map(function (c, i) {
				return '<td' + (numericCols.indexOf(i) > -1 ? ' class="num"' : '') + '>' + Dash.esc(c) + '</td>';
			}).join('') + '</tr>';
		}).join('');
		el.innerHTML = h + '</tbody></table>';
	};
})();
