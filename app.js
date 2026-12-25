(() => {
  'use strict';

  const TZ = 'Asia/Jerusalem';
  const DATA_URL = './shows.json';
  const SITE_URL = 'https://tomernim.github.io/Upcoming-Shows/';
  const STORAGE_SAVED = 'upcoming_shows_saved_v1';
  const STORAGE_THEME = 'upcoming_shows_theme_v1';
  const STORAGE_VIEW = 'upcoming_shows_view_v1';

  const HEB_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const HEB_DOW_SHORT = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
  const HEB_MONTHS = [
    'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
    'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'
  ];

  const REGIONS = {
    tlv: 'תל אביב',
    center: 'מרכז ושרון',
    north: 'צפון וחיפה',
    south: 'דרום',
    jerusalem: 'ירושלים'
  };
  const REGION_ORDER = ['tlv', 'center', 'north', 'jerusalem', 'south'];

  const CATEGORIES = {
    music: 'מוזיקה',
    standup: 'סטנדאפ',
    dance: 'מחול',
    podcast: 'פודקאסט',
    stage: 'במה ובידור',
    talk: 'שיח והרצאה',
    workshop: 'סדנה',
    other: 'אחר'
  };
  const CATEGORY_ORDER = ['music', 'standup', 'dance', 'podcast', 'stage', 'talk', 'workshop', 'other'];

  const FILTER_LABELS = {
    week: 'השבוע הקרוב',
    weekend: 'סופ״ש',
    new: 'חדשים',
    ticket: 'עם כרטיסים',
    saved: 'שמורים'
  };
  const VALID_FILTERS = new Set(Object.keys(FILTER_LABELS));

  const HOST_LABELS = {
    'basalon.co.il': 'Basalon',
    'forms.gle': 'Google Forms',
    'docs.google.com': 'Google Forms',
    'ticketmaster.co.il': 'Ticketmaster',
    'bio.link': 'bio.link',
    'linktr.ee': 'Linktree',
    'muzi.co.il': 'Muzi',
    'mevalim.co.il': 'Mevalim',
    'tickchak.co.il': 'Tickchak',
    'bar-giyora.co.il': 'Bar Giyora',
    'to-mix.co.il': 'To-Mix',
    'eventbuzz.co.il': 'Eventbuzz',
    'eventer.co.il': 'Eventer',
    'zappa-club.co.il': 'Zappa',
    'kupat.co.il': 'קופת ת״א',
    'leaan.co.il': 'לאן',
    'smarticket.co.il': 'Smarticket',
    'comy.co.il': 'קומי',
    'mazkeka.com': 'מזקקה'
  };

  /* ---------- DOM References ---------- */
  const $ = (id) => document.getElementById(id);
  const el = {
    header: $('site-header'),
    toolbar: $('toolbar'),
    headMeta: $('head-meta'),
    q: $('q'),
    qClear: $('q-clear'),
    region: $('region-filter'),
    cat: $('cat-filter'),
    selectsWrap: $('selects-wrap'),
    mobileFilterBtn: $('mobile-filter-btn'),
    mobileFilterCount: $('mobile-filter-count'),
    chips: $('chips'),
    navDesktop: $('month-nav-desktop'),
    navMobile: $('month-nav-mobile'),
    calToggle: $('cal-toggle'),
    calPanel: $('calendar-panel'),
    themeToggle: $('theme-toggle'),
    themeIcon: $('theme-icon'),
    activeBar: $('active-bar'),
    feed: $('feed'),
    emptyState: $('empty-state'),
    emptyReset: $('empty-reset'),
    errorState: $('error-state'),
    errorMsg: $('error-msg'),
    errorRetry: $('error-retry'),
    archive: $('archive'),
    archiveLabel: $('archive-label'),
    archiveBody: $('archive-body'),
    footerSource: $('footer-source'),
    footerDisclaimer: $('footer-disclaimer'),
    exportVisible: $('export-ics-visible'),
    exportVisibleLabel: $('export-ics-label'),
    exportSaved: $('export-ics-saved'),
    toast: $('toast'),
    themeMeta: document.querySelector('meta[name="theme-color"]')
  };
  const viewBtns = Array.from(document.querySelectorAll('.view-btn'));
  const chipBtns = Array.from(document.querySelectorAll('.chip[data-filter]'));

  /* ---------- State ---------- */
  let meta = {};
  let allShows = [];
  let upcomingShows = [];
  let pastShows = [];
  let lastFiltered = [];
  let savedMap = loadJson(STORAGE_SAVED, {});
  let todayIso = getTodayIso();
  let toastTimer = null;
  let lastScrollY = window.scrollY;
  let scrollSpyTicking = false;

  const state = {
    q: '',
    filters: new Set(),
    region: '',
    cat: '',
    artist: '',
    day: '',
    view: loadView(),
    calOpen: false
  };

  /* ---------- Utilities ---------- */
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  }

  function loadView() {
    try {
      const v = localStorage.getItem(STORAGE_VIEW);
      return v === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    try {
      const parsed = new URL(url, SITE_URL);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
    } catch {
      return '';
    }
  }

  function icon(name, cls = 'icon-sm') {
    return `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}" /></svg>`;
  }

  function normalizeHe(str) {
    return String(str ?? '')
      .toLowerCase()
      .normalize('NFKC')
      .replace(/[\u0591-\u05C7]/g, '')
      .replace(/[״׳"'`’‘”]+/g, '')
      .replace(/[.,!?;:()[\]{}\/\\־–—\-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/(^|\s)תא(?=\s|$)/g, '$1תל אביב')
      .replace(/(^|\s)ראשלצ(?=\s|$)/g, '$1ראשון לציון')
      .replace(/יי/g, 'י')
      .replace(/וו/g, 'ו');
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove('is-visible');
    }, 2400);
  }

  /* ---------- Date Helpers (Asia/Jerusalem) ---------- */
  function getTodayIso() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: TZ,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function parseIsoParts(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m, d };
  }

  function diffDays(fromIso, toIso) {
    const a = parseIsoParts(fromIso);
    const b = parseIsoParts(toIso);
    return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);
  }

  function addDaysIso(iso, days) {
    const { y, m, d } = parseIsoParts(iso);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  }

  function getWeekday(iso) {
    const { y, m, d } = parseIsoParts(iso);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  }

  function formatShortDate(iso) {
    const { m, d } = parseIsoParts(iso);
    return `${d}.${m}`;
  }

  function formatDayHeading(iso, endIso) {
    const startDay = HEB_DAYS[getWeekday(iso)];
    const s = parseIsoParts(iso);
    if (!endIso || endIso === iso) {
      return `${startDay} · ${s.d}.${s.m}`;
    }
    const endDay = HEB_DAYS[getWeekday(endIso)];
    const e = parseIsoParts(endIso);
    if (s.m === e.m && s.y === e.y) {
      return `${startDay}–${endDay} · ${s.d}–${e.d}.${s.m}`;
    }
    return `${startDay}–${endDay} · ${s.d}.${s.m}–${e.d}.${e.m}`;
  }

  function formatMonthLabel(monthKey, shortYear = false) {
    if (!monthKey || monthKey === 'tbd') return 'ללא תאריך';
    const [y, m] = monthKey.split('-').map(Number);
    const name = HEB_MONTHS[m - 1] || '';
    return shortYear ? name : `${name} ${y}`;
  }

  function formatUpdatedAt(iso) {
    if (!iso) return '';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    try {
      const weekday = new Intl.DateTimeFormat('he-IL', { timeZone: TZ, weekday: 'long' })
        .format(dt)
        .replace(/^יום\s+/, '');
      const parts = new Intl.DateTimeFormat('he-IL', {
        timeZone: TZ,
        day: 'numeric',
        month: 'numeric',
        year: 'numeric'
      }).format(dt);
      return `${weekday}, ${parts}`;
    } catch {
      return iso.slice(0, 10);
    }
  }

  function formatCountLabel(n, singular = 'הופעה', plural = 'הופעות') {
    return n === 1 ? `1 ${singular}` : `${n} ${plural}`;
  }

  function getRelativeBadge(show) {
    if (!show.date) return null;
    const startDiff = diffDays(todayIso, show.date);
    const endDiff = diffDays(todayIso, show.endDate || show.date);
    if (startDiff < 0 && endDiff >= 0) return { text: 'רץ עכשיו', soon: false };
    if (startDiff === 0) return { text: 'היום', soon: false };
    if (startDiff === 1) return { text: 'מחר', soon: false };
    if (startDiff === 2) return { text: 'בעוד יומיים', soon: true };
    if (startDiff >= 3 && startDiff <= 6) return { text: `בעוד ${startDiff} ימים`, soon: true };
    return null;
  }

  function isPastShow(show) {
    if (show.date) {
      return diffDays(todayIso, show.endDate || show.date) < 0;
    }
    if (show.monthKey && /^\d{4}-\d{2}$/.test(show.monthKey)) {
      return show.monthKey < todayIso.slice(0, 7);
    }
    return false;
  }

  function isInNextWeek(show) {
    if (!show.date) return false;
    const startDiff = diffDays(todayIso, show.date);
    const endDiff = diffDays(todayIso, show.endDate || show.date);
    return endDiff >= 0 && startDiff <= 7;
  }

  function isWeekendShow(show) {
    if (!show.date) return false;
    const start = show.date < todayIso ? todayIso : show.date;
    const end = show.endDate || show.date;
    const span = Math.min(diffDays(start, end), 14);
    for (let i = 0; i <= span; i++) {
      const dow = getWeekday(addDaysIso(start, i));
      if (dow === 4 || dow === 5 || dow === 6) return true;
    }
    return false;
  }

  function isNewShow(show) {
    const now = Date.now();
    const addedMs = show.addedAt ? Date.parse(show.addedAt) : NaN;
    if (typeof show.isNew === 'boolean') {
      if (!show.isNew) return false;
      if (!Number.isNaN(addedMs) && now - addedMs > 7 * 86400000) return false;
      return true;
    }
    if (!Number.isNaN(addedMs)) {
      return now - addedMs <= 48 * 3600000;
    }
    return false;
  }

  function isStoryExpired(show) {
    if (!show.storyUrl || !show.storyExpiresAt) return false;
    const exp = Date.parse(show.storyExpiresAt);
    return !Number.isNaN(exp) && Date.now() > exp;
  }

  function matchesDay(show, dayIso) {
    if (!show.date) return false;
    return dayIso >= show.date && dayIso <= (show.endDate || show.date);
  }

  /* ---------- Enrich Show Data ---------- */
  function getHostLabel(url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
      if (HOST_LABELS[host]) return HOST_LABELS[host];
      for (const [domain, label] of Object.entries(HOST_LABELS)) {
        if (host.endsWith('.' + domain)) return label;
      }
      return host;
    } catch {
      return '';
    }
  }

  function formatTimeText(show) {
    const parts = [];
    if (show.doorsTime) parts.push(`דלתות ${show.doorsTime}`);
    if (show.showTime) {
      if (parts.length) {
        const lbl = show.showTimeLabel || 'מופע';
        parts.push(lbl.endsWith('־') ? `${lbl}${show.showTime}` : `${lbl} ${show.showTime}`);
      } else {
        parts.push(show.showTime);
      }
    }
    if (parts.length) return { text: parts.join(' · '), known: true };
    if (show.timeText) return { text: show.timeText, known: false };
    return { text: '', known: false };
  }

  function formatLocation(show) {
    if (show.venue || show.address || show.city) {
      const parts = [];
      if (show.venue) parts.push(show.venue);
      if (show.address) {
        parts.push(show.address);
      } else if (show.city && show.city !== show.venue) {
        parts.push(show.city);
      }
      const display = parts.join(', ');
      const query = show.address
        ? (show.venue ? `${show.venue}, ${show.address}` : show.address)
        : (show.city && show.city !== show.venue ? `${show.venue}, ${show.city}, ישראל` : `${show.venue || show.city}, ישראל`);
      return {
        display,
        known: true,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
        wazeUrl: `https://waze.com/ul?q=${encodeURIComponent(query)}&navigate=yes`
      };
    }
    return {
      display: show.locationText || '',
      known: false,
      mapsUrl: '',
      wazeUrl: ''
    };
  }

  function enrichShow(raw) {
    const monthKey = raw.monthKey || (raw.date ? raw.date.slice(0, 7) : 'tbd');
    const allArtists = Array.from(new Set([
      ...(raw.headliners || []),
      ...(raw.participants || [])
    ].filter(Boolean)));
    const normalizedArtists = new Set([
      ...allArtists.map(normalizeHe),
      ...(raw.aliases || []).map(normalizeHe)
    ]);
    const dateWords = raw.date
      ? [
          formatShortDate(raw.date),
          HEB_DAYS[getWeekday(raw.date)],
          formatMonthLabel(monthKey)
        ]
      : [raw.dateLabel || '', formatMonthLabel(monthKey)];

    const searchBlob = normalizeHe([
      raw.title,
      raw.subtitle,
      raw.venue,
      raw.address,
      raw.city,
      REGIONS[raw.region] || '',
      CATEGORIES[raw.category] || '',
      ...allArtists,
      ...(raw.aliases || []),
      ...dateWords,
      raw.instagramHandle ? `@${raw.instagramHandle}` : '',
      raw.instagramHandle || '',
      raw.sourceText,
      raw.note,
      raw.statusText
    ].filter(Boolean).join(' '));

    return {
      ...raw,
      monthKey,
      allArtists,
      _normArtists: normalizedArtists,
      _searchBlob: searchBlob,
      _time: formatTimeText(raw),
      _loc: formatLocation(raw),
      _sortKey: raw.date
        ? `${raw.date}T${raw.showTime || raw.doorsTime || '99:99'}`
        : `${monthKey}-99T99:99`
    };
  }

  /* ---------- Calendar Export (.ics & Google Calendar) ---------- */
  function israelWallToUtcStamp(isoDate, hhmm) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const [hh, mm] = hhmm.split(':').map(Number);
    const guessUtc = Date.UTC(y, m - 1, d, hh, mm, 0);
    try {
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: TZ,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      const getPart = (parts, type) => Number(parts.find((p) => p.type === type)?.value || 0);
      const parts = fmt.formatToParts(new Date(guessUtc));
      const actualHour = getPart(parts, 'hour') % 24;
      const asUtc = Date.UTC(
        getPart(parts, 'year'),
        getPart(parts, 'month') - 1,
        getPart(parts, 'day'),
        actualHour,
        getPart(parts, 'minute'),
        0
      );
      const offsetMs = asUtc - guessUtc;
      return new Date(guessUtc - offsetMs);
    } catch {
      return new Date(guessUtc - 2 * 3600000);
    }
  }

  function toUtcIcsStamp(dateObj) {
    const pad = (n) => String(n).padStart(2, '0');
    return (
      dateObj.getUTCFullYear() +
      pad(dateObj.getUTCMonth() + 1) +
      pad(dateObj.getUTCDate()) +
      'T' +
      pad(dateObj.getUTCHours()) +
      pad(dateObj.getUTCMinutes()) +
      '00Z'
    );
  }

  function toCompactDate(iso) {
    return iso.replace(/-/g, '');
  }

  function toCompactWall(iso, hhmm) {
    return `${toCompactDate(iso)}T${hhmm.replace(':', '')}00`;
  }

  function addHoursWall(iso, hhmm, hours) {
    const [y, m, d] = iso.split('-').map(Number);
    const [hh, mm] = hhmm.split(':').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, hh + hours, mm));
    const pad = (n) => String(n).padStart(2, '0');
    const outIso = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
    const outHhmm = `${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`;
    return { iso: outIso, hhmm: outHhmm };
  }

  function safeInstagramUrl(handle) {
    const clean = String(handle ?? '').replace(/[\r\n]+/g, '').trim().replace(/^@+/, '');
    if (!clean) return '';
    return `https://www.instagram.com/${encodeURIComponent(clean)}/`;
  }

  function buildEventDescription(show) {
    const lines = [];
    if (show.subtitle) lines.push(show.subtitle);
    if (show._time.text) lines.push(`שעה: ${show._time.text}`);
    if (show.participants?.length) {
      lines.push(`${show.participantsLabel || 'עם'}: ${show.participants.join(', ')}`);
    }
    if (show.priceText) lines.push(`מחיר: ${show.priceText}`);
    const ticketLink = safeUrl(show.ticketUrl);
    const igLink = safeInstagramUrl(show.instagramHandle);
    if (ticketLink) lines.push(`כרטיסים: ${ticketLink}`);
    else if (igLink) lines.push(`אינסטגרם: ${igLink}`);
    if (show.note) lines.push(show.note);
    lines.push(`מקור: ${SITE_URL}`);
    return lines.join('\n');
  }

  function buildGoogleCalUrl(show) {
    if (!show.date) return '';
    const title = show.subtitle ? `${show.title} — ${show.subtitle}` : show.title;
    const isMulti = show.endDate && show.endDate !== show.date;
    const startTime = !isMulti ? (show.showTime || show.doorsTime || '') : '';
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: title,
      details: buildEventDescription(show)
    });
    if (show._loc.known) params.set('location', show._loc.display);
    if (startTime) {
      const end = addHoursWall(show.date, startTime, 2);
      params.set('dates', `${toCompactWall(show.date, startTime)}/${toCompactWall(end.iso, end.hhmm)}`);
      params.set('ctz', TZ);
    } else {
      const endNext = addDaysIso(show.endDate || show.date, 1);
      params.set('dates', `${toCompactDate(show.date)}/${toCompactDate(endNext)}`);
    }
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  function escIcs(text) {
    return String(text ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function buildIcsContent(shows) {
    const stamp = toUtcIcsStamp(new Date());
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Upcoming Shows//tomernim//HE',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:הופעות קרובות',
      `X-WR-TIMEZONE:${TZ}`
    ];

    for (const show of shows) {
      if (!show.date) continue;
      const isMulti = show.endDate && show.endDate !== show.date;
      const startTime = !isMulti ? (show.showTime || show.doorsTime || '') : '';
      const summary = show.subtitle ? `${show.title} — ${show.subtitle}` : show.title;
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${escIcs(show.id)}@upcoming-shows.tomernim.github.io`);
      lines.push(`DTSTAMP:${stamp}`);
      if (startTime) {
        const startUtc = israelWallToUtcStamp(show.date, startTime);
        const endUtc = new Date(startUtc.getTime() + 2 * 3600000);
        lines.push(`DTSTART:${toUtcIcsStamp(startUtc)}`);
        lines.push(`DTEND:${toUtcIcsStamp(endUtc)}`);
      } else {
        const endNext = addDaysIso(show.endDate || show.date, 1);
        lines.push(`DTSTART;VALUE=DATE:${toCompactDate(show.date)}`);
        lines.push(`DTEND;VALUE=DATE:${toCompactDate(endNext)}`);
      }
      lines.push(`SUMMARY:${escIcs(summary)}`);
      lines.push(`DESCRIPTION:${escIcs(buildEventDescription(show))}`);
      if (show._loc.known) lines.push(`LOCATION:${escIcs(show._loc.display)}`);
      const url = (safeUrl(show.ticketUrl) || safeInstagramUrl(show.instagramHandle)).replace(/[\r\n]+/g, '');
      if (url) lines.push(`URL:${url}`);
      lines.push('END:VEVENT');
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  function downloadIcs(shows, filename) {
    const dated = shows.filter((s) => Boolean(s.date));
    if (!dated.length) {
      showToast('אין הופעות עם תאריך מדויק לייצוא');
      return;
    }
    const blob = new Blob([buildIcsContent(dated)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(dated.length === 1 ? 'קובץ היומן הורד' : `הורדו ${dated.length} הופעות ליומן`);
  }

  /* ---------- Sharing ---------- */
  function buildShareText(show) {
    const parts = [];
    const title = show.subtitle ? `${show.title} — ${show.subtitle}` : show.title;
    parts.push(`🎵 ${title}`);
    parts.push(show.date ? `📅 ${formatDayHeading(show.date, show.endDate)}` : `📅 ${show.dateLabel || ''}`);
    if (show._time.known) parts.push(`🕒 ${show._time.text}`);
    if (show._loc.known) parts.push(`📍 ${show._loc.display}`);
    if (show.priceText) parts.push(`🎟️ ${show.priceText}`);
    const link = safeUrl(show.ticketUrl) || safeInstagramUrl(show.instagramHandle) || SITE_URL;
    parts.push(link);
    return parts.filter(Boolean).join('\n');
  }

  async function copyShowText(show) {
    const text = buildShareText(show);
    try {
      await navigator.clipboard.writeText(text);
      showToast('פרטי ההופעה הועתקו');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('פרטי ההופעה הועתקו');
    }
  }

  /* ---------- Filtering & URL Sync ---------- */
  function readUrlState() {
    const params = new URLSearchParams(window.location.search);
    state.q = (params.get('q') || '').trim();
    const fRaw = (params.get('f') || '').split(',').map((s) => s.trim()).filter((s) => VALID_FILTERS.has(s));
    state.filters = new Set(fRaw);
    state.region = params.get('region') || '';
    state.cat = params.get('cat') || '';
    state.artist = (params.get('artist') || '').trim();
    const day = params.get('day') || '';
    state.day = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '';
    const v = params.get('view');
    if (v === 'list' || v === 'grid') state.view = v;
  }

  function writeUrlState() {
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.filters.size) params.set('f', Array.from(state.filters).join(','));
    if (state.region) params.set('region', state.region);
    if (state.cat) params.set('cat', state.cat);
    if (state.artist) params.set('artist', state.artist);
    if (state.day) params.set('day', state.day);
    if (state.view === 'list') params.set('view', 'list');
    const qs = params.toString();
    const next = qs ? `${window.location.pathname}?${qs}${window.location.hash}` : `${window.location.pathname}${window.location.hash}`;
    try {
      window.history.replaceState(null, '', next);
    } catch {
      // Ignore in sandboxed contexts.
    }
  }

  function matchesBaseFilters(show) {
    if (state.region && show.region !== state.region) return false;
    if (state.cat && show.category !== state.cat) return false;
    if (state.day && !matchesDay(show, state.day)) return false;
    if (state.artist) {
      const target = normalizeHe(state.artist);
      if (!show._normArtists.has(target) && normalizeHe(show.title) !== target) {
        return false;
      }
    }
    if (state.q) {
      const tokens = normalizeHe(state.q).split(' ').filter(Boolean);
      for (const tok of tokens) {
        if (!show._searchBlob.includes(tok)) return false;
      }
    }
    return true;
  }

  function matchesChip(show, key) {
    switch (key) {
      case 'week': return isInNextWeek(show);
      case 'weekend': return isWeekendShow(show);
      case 'new': return isNewShow(show);
      case 'ticket': return Boolean(safeUrl(show.ticketUrl));
      case 'saved': return Boolean(savedMap[show.id]);
      default: return true;
    }
  }

  function hasAnyFilter() {
    return Boolean(
      state.q ||
      state.filters.size ||
      state.region ||
      state.cat ||
      state.artist ||
      state.day
    );
  }

  function resetAllFilters() {
    state.q = '';
    state.filters.clear();
    state.region = '';
    state.cat = '';
    state.artist = '';
    state.day = '';
    syncControlsToState();
    render();
  }

  /* ---------- Rendering Helpers ---------- */
  function renderTextWithArtists(text, artists) {
    if (!text) return '';
    const unique = Array.from(new Set((artists || []).filter(Boolean))).sort((a, b) => b.length - a.length);
    if (!unique.length) return esc(text);
    const pattern = new RegExp(`(${unique.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
    return text.split(pattern).map((part) => {
      if (unique.includes(part)) {
        return `<button type="button" class="artist-link" data-artist="${esc(part)}" title="הצג את כל ההופעות של ${esc(part)}">${esc(part)}</button>`;
      }
      return esc(part);
    }).join('');
  }

  function renderTitleHtml(show) {
    const inner = show.titleDir === 'ltr' ? `<bdi dir="ltr">${esc(show.title)}</bdi>` : esc(show.title);
    const normTitle = normalizeHe(show.title);
    const singleArtist = (show.headliners || []).find((a) => normalizeHe(a) === normTitle);
    if (singleArtist) {
      return `<button type="button" class="title-artist-btn" data-artist="${esc(singleArtist)}" title="הצג את כל ההופעות של ${esc(singleArtist)}">${inner}</button>`;
    }
    if (show.headliners?.length && show.headliners.some((a) => show.title.includes(a))) {
      return renderTextWithArtists(show.title, show.headliners);
    }
    return inner;
  }

  function renderParticipantsHtml(show) {
    if (!show.participants?.length) return '';
    const label = esc(show.participantsLabel || 'עם');
    const items = show.participants.map(
      (name) => `<button type="button" class="artist-link" data-artist="${esc(name)}" title="הצג את כל ההופעות של ${esc(name)}">${esc(name)}</button>`
    );
    let joined = '';
    if (items.length === 1) {
      joined = items[0];
    } else {
      joined = `${items.slice(0, -1).join(', ')} <span class="no-break">ו${items[items.length - 1]}</span>`;
    }
    return `<p class="participants"><b>${label}:</b> ${joined}</p>`;
  }

  function renderLocationHtml(show, compact = false) {
    if (!show._loc.display) return '';
    if (!show._loc.known) {
      return `<div class="meta-row meta-muted">${icon('pin', 'icon-sm')}<span>${esc(show._loc.display)}</span></div>`;
    }
    const waze = compact
      ? ''
      : `<a class="waze-link" href="${esc(show._loc.wazeUrl)}" target="_blank" rel="noopener noreferrer" aria-label="נווט אל ${esc(show._loc.display)} ב־Waze">Waze</a>`;
    return `
      <div class="meta-row">
        ${icon('pin', 'icon-sm')}
        <span class="loc-wrap">
          <a class="map-link" href="${esc(show._loc.mapsUrl)}" target="_blank" rel="noopener noreferrer" title="פתח במפות Google">${esc(show._loc.display)}</a>
          ${waze}
        </span>
      </div>`;
  }

  function renderTimeHtml(show) {
    if (!show._time.text) return '';
    const cls = show._time.known ? '' : ' meta-muted';
    return `<div class="meta-row${cls}">${icon('clock', 'icon-sm')}<span>${esc(show._time.text)}</span></div>`;
  }

  function renderCtasHtml(show, compact = false) {
    const ticketHref = safeUrl(show.ticketUrl);
    const storyHref = safeUrl(show.storyUrl);
    const storyExpired = isStoryExpired(show);
    const igHref = show.instagramHandle ? `https://www.instagram.com/${encodeURIComponent(show.instagramHandle)}/` : '';
    const parts = [];
    let expiryNote = '';

    if (ticketHref) {
      const isBio = show.ticketType === 'bio';
      const isReg = show.ticketType === 'registration';
      const label = show.ticketLabel || (isReg ? 'להרשמה' : isBio ? 'כרטיסים בביו' : 'לכרטיסים');
      const host = getHostLabel(ticketHref);
      const cls = isBio ? 'btn btn-bio' : 'btn btn-ticket';
      parts.push(
        `<a class="${cls}" href="${esc(ticketHref)}" target="_blank" rel="noopener noreferrer">` +
        `<span>${esc(label)}</span>` +
        (!compact && host ? `<span class="btn-host">· ${esc(host)}</span>` : '') +
        icon('ext', 'icon-xs') +
        `</a>`
      );
    }

    if (storyHref && !storyExpired) {
      const cls = ticketHref ? 'btn btn-story is-compact' : 'btn btn-story';
      parts.push(
        `<a class="${cls}" href="${esc(storyHref)}" target="_blank" rel="noopener noreferrer">` +
        icon('ig', 'icon-sm') +
        `<span>לסטורי</span>` +
        `</a>`
      );
      if (!ticketHref && igHref && !compact) {
        parts.push(
          `<a class="btn btn-search-fallback is-compact" href="${esc(igHref)}" target="_blank" rel="noopener noreferrer" title="פרופיל אינסטגרם (קישור קבוע)">` +
          `<bdi dir="ltr">@${esc(show.instagramHandle)}</bdi>` +
          `</a>`
        );
      }
    } else if (igHref && (storyExpired || !ticketHref)) {
      const cls = ticketHref ? 'btn btn-story is-compact' : 'btn btn-story';
      const label = compact ? 'פרופיל' : `פרופיל <bdi dir="ltr">@${esc(show.instagramHandle)}</bdi>`;
      parts.push(
        `<a class="${cls}" href="${esc(igHref)}" target="_blank" rel="noopener noreferrer" title="עמוד האינסטגרם (קישור קבוע)">` +
        icon('ig', 'icon-sm') +
        `<span>${label}</span>` +
        `</a>`
      );
      if (storyExpired) {
        expiryNote = 'קישור הסטורי פג תוקף · הועבר לפרופיל האינסטגרם';
      }
    }

    if (!ticketHref && (!storyHref || storyExpired) && !compact) {
      const qParts = [show.title, show.venue || show.city || '', 'כרטיסים'].filter(Boolean).join(' ');
      const searchHref = `https://www.google.com/search?q=${encodeURIComponent(qParts)}`;
      parts.push(
        `<a class="btn btn-search-fallback is-compact" href="${esc(searchHref)}" target="_blank" rel="noopener noreferrer">` +
        icon('search', 'icon-xs') +
        `<span>חפש כרטיסים</span>` +
        `</a>`
      );
    }

    return { html: parts.join(''), expiryNote };
  }

  function renderUtilsHtml(show) {
    const bits = [];
    if (show.date) {
      const gcal = buildGoogleCalUrl(show);
      bits.push(`
        <details class="popover-wrap" data-popover="cal">
          <summary class="util-btn" aria-label="הוסף ליומן" title="הוסף ליומן">
            ${icon('calendar-plus', 'icon-sm')}
          </summary>
          <div class="popover-menu" role="menu">
            <a class="popover-item" role="menuitem" href="${esc(gcal)}" target="_blank" rel="noopener noreferrer">
              ${icon('calendar', 'icon-sm')}<span>Google Calendar</span>
            </a>
            <button type="button" class="popover-item" role="menuitem" data-action="ics" data-id="${esc(show.id)}">
              ${icon('download', 'icon-sm')}<span>הורד קובץ .ics</span>
            </button>
          </div>
        </details>
      `);
    }

    const waHref = `https://wa.me/?text=${encodeURIComponent(buildShareText(show))}`;
    bits.push(`
      <details class="popover-wrap" data-popover="share" data-id="${esc(show.id)}">
        <summary class="util-btn" aria-label="שתף הופעה" title="שתף הופעה">
          ${icon('share', 'icon-sm')}
        </summary>
        <div class="popover-menu" role="menu">
          <a class="popover-item" role="menuitem" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">
            ${icon('chat', 'icon-sm')}<span>שלח ב־WhatsApp</span>
          </a>
          <button type="button" class="popover-item" role="menuitem" data-action="copy" data-id="${esc(show.id)}">
            ${icon('copy', 'icon-sm')}<span>העתק פרטים</span>
          </button>
        </div>
      </details>
    `);
    return bits.join('');
  }

  function renderSaveButtonsHtml(show) {
    const current = savedMap[show.id] || '';
    const isInt = current === 'interested';
    const isGoing = current === 'going';
    return `
      <div class="save-group" role="group" aria-label="שמירה אישית">
        <button type="button" class="icon-toggle" data-save="interested" data-id="${esc(show.id)}" aria-pressed="${isInt}" aria-label="סמן כמעניין אותי" title="${isInt ? 'הסר ממעניין אותי' : 'מעניין אותי'}">
          ${icon(isInt ? 'star-fill' : 'star', 'icon-sm')}
        </button>
        <button type="button" class="icon-toggle" data-save="going" data-id="${esc(show.id)}" aria-pressed="${isGoing}" aria-label="סמן שאני הולך" title="${isGoing ? 'הסר מהולך' : 'קניתי כרטיס / הולך'}">
          ${icon(isGoing ? 'check' : 'ticket', 'icon-sm')}
          ${isGoing ? '<span>הולך</span>' : ''}
        </button>
      </div>
    `;
  }

  function renderGridCard(show, isArchive = false) {
    const saved = savedMap[show.id] || '';
    const rel = !isArchive ? getRelativeBadge(show) : null;
    const isNew = !isArchive && isNewShow(show);
    const catLabel = CATEGORIES[show.category] || '';
    const dateLabel = show.date ? formatDayHeading(show.date, show.endDate) : (show.dateLabel || 'תאריך לא צוין');
    const ctas = renderCtasHtml(show, false);

    const tags = [];
    if (show.status === 'low' || show.status === 'sold_out') {
      tags.push(`<span class="badge badge-status">${esc(show.statusText || (show.status === 'sold_out' ? 'אזל' : 'כרטיסים אחרונים'))}</span>`);
    }
    if (show.priceText) {
      const checked = show.priceCheckedAt ? ` (נבדק ${esc(show.priceCheckedAt)})` : '';
      tags.push(`<span class="badge badge-price">${esc(show.priceText)}${checked}</span>`);
    }

    const notes = [show.sourceText, show.note, ctas.expiryNote].filter(Boolean);
    const dayAttr = show.date ? ` data-day="${esc(show.date)}"` : '';

    return `
      <article class="card${saved === 'going' ? ' is-going' : ''}" id="show-${esc(show.id)}"${dayAttr}>
        <div class="card-main">
          <div class="card-top">
            <div class="card-top-right">
              <span class="date-stamp">${esc(dateLabel)}</span>
              ${rel ? `<span class="badge badge-rel${rel.soon ? ' is-soon' : ''}">${esc(rel.text)}</span>` : ''}
              ${catLabel ? `<span class="badge badge-cat">${esc(catLabel)}</span>` : ''}
              ${isNew ? `<span class="badge badge-new">חדש</span>` : ''}
            </div>
            ${!isArchive ? renderSaveButtonsHtml(show) : ''}
          </div>
          <h3 class="card-title">${renderTitleHtml(show)}</h3>
          ${show.subtitle ? `<p class="card-sub">${renderTextWithArtists(show.subtitle, show.headliners)}</p>` : ''}
          <div class="meta">
            ${renderTimeHtml(show)}
            ${renderLocationHtml(show, false)}
          </div>
          ${renderParticipantsHtml(show)}
          ${notes.length ? `<p class="card-note">${esc(notes.join(' · '))}</p>` : ''}
        </div>
        <div class="card-side">
          ${tags.length ? `<div class="card-tags">${tags.join('')}</div>` : ''}
          <div class="card-foot">
            ${ctas.html ? `<div class="card-ctas">${ctas.html}</div>` : ''}
            ${!isArchive ? `<div class="card-utils">${renderUtilsHtml(show)}</div>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  function renderListRow(show, isArchive = false, showDate = false) {
    const saved = savedMap[show.id] || '';
    const isNew = !isArchive && isNewShow(show);
    const catLabel = CATEGORIES[show.category] || '';
    const ctas = renderCtasHtml(show, true);
    const dayAttr = show.date ? ` data-day="${esc(show.date)}"` : '';
    const dateLabel = showDate
      ? `<span class="date-stamp">${esc(show.date ? formatDayHeading(show.date, show.endDate) : (show.dateLabel || 'תאריך לא צוין'))}</span>`
      : '';

    return `
      <article class="row-card${saved === 'going' ? ' is-going' : ''}" id="show-${esc(show.id)}"${dayAttr}>
        <div class="row-main">
          <div class="row-title-line">
            ${dateLabel}
            <h3 class="card-title">${renderTitleHtml(show)}</h3>
            ${catLabel ? `<span class="badge badge-cat">${esc(catLabel)}</span>` : ''}
            ${isNew ? `<span class="badge badge-new">חדש</span>` : ''}
            ${show.status === 'low' || show.status === 'sold_out' ? `<span class="badge badge-status">${esc(show.statusText || 'כרטיסים אחרונים')}</span>` : ''}
            ${show.priceText ? `<span class="badge badge-price">${esc(show.priceText)}</span>` : ''}
          </div>
          ${show.subtitle ? `<p class="card-sub">${renderTextWithArtists(show.subtitle, show.headliners)}</p>` : ''}
          <div class="row-meta-inline">
            ${renderTimeHtml(show)}
            ${renderLocationHtml(show, true)}
          </div>
          ${show.participants?.length ? renderParticipantsHtml(show) : ''}
        </div>
        <div class="row-actions">
          ${ctas.html}
          ${!isArchive ? renderUtilsHtml(show) : ''}
          ${!isArchive ? renderSaveButtonsHtml(show) : ''}
        </div>
      </article>
    `;
  }

  function groupByMonth(shows) {
    const map = new Map();
    for (const s of shows) {
      const k = s.monthKey || 'tbd';
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }

  function groupByDay(shows) {
    const map = new Map();
    for (const s of shows) {
      const k = s.date ? `${s.date}|${s.endDate || ''}` : `tbd|${s.dateLabel || ''}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    }
    return Array.from(map.entries());
  }

  function renderHeaderMeta(visibleCount) {
    const total = upcomingShows.length;
    const months = Array.from(new Set(upcomingShows.map((s) => s.monthKey).filter((k) => k && k !== 'tbd'))).sort();
    const range = months.length === 0
      ? ''
      : months.length === 1
        ? formatMonthLabel(months[0])
        : `${formatMonthLabel(months[0])} – ${formatMonthLabel(months[months.length - 1])}`;
    const updated = formatUpdatedAt(meta.updatedAt);

    const bits = [];
    if (hasAnyFilter()) {
      bits.push(`<span class="meta-stat">מציג <b>${visibleCount}</b> מתוך ${total}</span>`);
    } else {
      bits.push(`<span class="meta-stat"><b>${total}</b> ${total === 1 ? 'הופעה' : 'הופעות'}</span>`);
    }
    if (range) bits.push(`<span class="meta-sep" aria-hidden="true">·</span><span class="meta-stat">${esc(range)}</span>`);
    if (updated) bits.push(`<span class="meta-sep" aria-hidden="true">·</span><span class="meta-stat">עודכן: ${esc(updated)}</span>`);
    el.headMeta.innerHTML = bits.join('');
  }

  function populateSelects() {
    const regionCounts = {};
    const catCounts = {};
    for (const s of upcomingShows) {
      if (s.region) regionCounts[s.region] = (regionCounts[s.region] || 0) + 1;
      if (s.category) catCounts[s.category] = (catCounts[s.category] || 0) + 1;
    }

    el.region.innerHTML = '<option value="">כל האזורים</option>' +
      REGION_ORDER.filter((r) => regionCounts[r]).map(
        (r) => `<option value="${r}">${esc(REGIONS[r])} (${regionCounts[r]})</option>`
      ).join('');

    el.cat.innerHTML = '<option value="">כל הסוגים</option>' +
      CATEGORY_ORDER.filter((c) => catCounts[c]).map(
        (c) => `<option value="${c}">${esc(CATEGORIES[c])} (${catCounts[c]})</option>`
      ).join('');

    if (state.region && !regionCounts[state.region]) state.region = '';
    if (state.cat && !catCounts[state.cat]) state.cat = '';
  }

  function renderChipCounts(basePool) {
    for (const key of VALID_FILTERS) {
      const otherActive = Array.from(state.filters).filter((k) => k !== key);
      const count = basePool.filter(
        (s) => otherActive.every((ok) => matchesChip(s, ok)) && matchesChip(s, key)
      ).length;
      const badge = el.chips.querySelector(`[data-count-for="${key}"]`);
      if (badge) badge.textContent = String(count);
    }
  }

  function renderMonthNav(visibleMonthKeys) {
    const allMonthKeys = Array.from(new Set(upcomingShows.map((s) => s.monthKey).filter((k) => k && k !== 'tbd'))).sort();
    const visibleSet = new Set(visibleMonthKeys);
    const shortLabels = allMonthKeys.length >= 3;
    const html = allMonthKeys.map((k) => {
      const isEmpty = !visibleSet.has(k);
      const label = shortLabels ? formatMonthLabel(k, true) : formatMonthLabel(k, false);
      return `<a href="#m-${esc(k)}" data-month="${esc(k)}" class="${isEmpty ? 'is-empty' : ''}">${esc(label)}</a>`;
    }).join('');
    el.navDesktop.innerHTML = html;
    el.navMobile.innerHTML = html;
    el.navMobile.hidden = visibleMonthKeys.length <= 1;
  }

  function renderActiveBar(visibleCount) {
    if (!hasAnyFilter()) {
      el.activeBar.hidden = true;
      el.activeBar.innerHTML = '';
      return;
    }

    const pills = [];
    const addPill = (label, removeType, removeVal = '') => {
      pills.push(
        `<button type="button" class="active-pill" data-remove-type="${esc(removeType)}" data-remove-val="${esc(removeVal)}" aria-label="הסר סינון ${esc(label)}">` +
        `<span>${esc(label)}</span>${icon('x', 'icon-xs')}</button>`
      );
    };

    if (state.q) addPill(`חיפוש: ״${state.q}״`, 'q');
    if (state.artist) addPill(`אמן: ${state.artist}`, 'artist');
    if (state.day) addPill(`תאריך: ${formatDayHeading(state.day)}`, 'day');
    if (state.region) addPill(REGIONS[state.region] || state.region, 'region');
    if (state.cat) addPill(CATEGORIES[state.cat] || state.cat, 'cat');
    for (const f of state.filters) addPill(FILTER_LABELS[f], 'filter', f);

    el.activeBar.innerHTML = `
      <div class="active-bar-left">
        <span class="active-count">מציג ${visibleCount} מתוך ${upcomingShows.length}</span>
        ${pills.join('')}
      </div>
      <button type="button" class="reset-link" id="active-reset">נקה הכול</button>
    `;
    el.activeBar.hidden = false;
  }

  function renderCalendar(pool) {
    if (!state.calOpen) {
      el.calPanel.hidden = true;
      return;
    }
    const dayCounts = new Map();
    const daySaved = new Set();
    const monthShows = new Map();

    for (const s of pool) {
      if (!s.date) continue;
      const span = Math.min(diffDays(s.date, s.endDate || s.date), 14);
      for (let i = 0; i <= span; i++) {
        const d = addDaysIso(s.date, i);
        dayCounts.set(d, (dayCounts.get(d) || 0) + 1);
        if (savedMap[s.id]) daySaved.add(d);
        const mk = d.slice(0, 7);
        if (!monthShows.has(mk)) monthShows.set(mk, new Set());
        monthShows.get(mk).add(s.id);
      }
    }

    const months = Array.from(monthShows.keys()).sort();
    if (!months.length) {
      el.calPanel.innerHTML = '<p class="card-note">אין הופעות עם תאריך מדויק בסינון הנוכחי.</p>';
      el.calPanel.hidden = false;
      return;
    }

    const monthsHtml = months.map((mk) => {
      const [y, m] = mk.split('-').map(Number);
      const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
      const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const monthUniqueCount = monthShows.get(mk)?.size || 0;
      const cells = HEB_DOW_SHORT.map((d) => `<span class="cal-dow" aria-hidden="true">${d}</span>`);
      for (let i = 0; i < firstDow; i++) {
        cells.push('<span class="cal-cell is-pad" aria-hidden="true"></span>');
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const iso = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const cnt = dayCounts.get(iso) || 0;
        const cls = ['cal-cell'];
        if (iso === todayIso) cls.push('is-today');
        if (cnt) cls.push('has-shows');
        if (daySaved.has(iso)) cls.push('has-saved');
        if (state.day === iso) cls.push('is-selected');

        if (cnt) {
          const dots = '<span class="cal-dot"></span>'.repeat(Math.min(cnt, 3));
          cells.push(
            `<button type="button" class="${cls.join(' ')}" data-cal-day="${iso}" aria-label="${formatDayHeading(iso)}, ${formatCountLabel(cnt)}" aria-pressed="${state.day === iso}">` +
            `<span>${day}</span><span class="cal-dots" aria-hidden="true">${dots}</span></button>`
          );
        } else {
          cells.push(`<span class="${cls.join(' ')}">${day}</span>`);
        }
      }
      return `
        <div class="cal-month">
          <div class="cal-month-title">
            <span>${esc(formatMonthLabel(mk))}</span>
            <small>${monthUniqueCount ? formatCountLabel(monthUniqueCount) : ''}</small>
          </div>
          <div class="cal-grid">${cells.join('')}</div>
        </div>
      `;
    }).join('');

    el.calPanel.innerHTML = `
      <div class="cal-head">
        <h2>${icon('calendar', 'icon-sm')}<span>בחר יום בלוח השנה</span></h2>
        <div class="cal-legend">
          <span><i class="legend-dot" aria-hidden="true"></i>הופעה</span>
          <span><i class="legend-dot is-saved" aria-hidden="true"></i>שמור</span>
        </div>
      </div>
      <div class="cal-months">${monthsHtml}</div>
    `;
    el.calPanel.hidden = false;
  }

  function renderArchive() {
    if (!pastShows.length) {
      el.archive.hidden = true;
      return;
    }
    el.archiveLabel.textContent = `הופעות שעברו (${pastShows.length})`;
    const rows = pastShows.slice().reverse().map((s) => renderListRow(s, true, true)).join('');
    el.archiveBody.innerHTML = `<div class="day-rows">${rows}</div>`;
    el.archive.hidden = false;
  }

  function renderFooterExports(visibleShows) {
    const visibleDated = visibleShows.filter((s) => s.date).length;
    el.exportVisibleLabel.textContent = hasAnyFilter()
      ? `הורד תוצאות ליומן (${visibleDated})`
      : `הורד את כל ההופעות ליומן (${visibleDated})`;
    el.exportVisible.disabled = visibleDated === 0;

    const savedDated = upcomingShows.filter((s) => s.date && savedMap[s.id]).length;
    el.exportSaved.hidden = savedDated === 0;
    if (savedDated > 0) {
      el.exportSaved.querySelector('span').textContent = `הורד שמורים ליומן (${savedDated})`;
    }
  }

  function syncControlsToState() {
    if (el.q.value !== state.q) el.q.value = state.q;
    el.qClear.hidden = !state.q;
    el.region.value = state.region;
    el.region.classList.toggle('has-value', Boolean(state.region));
    el.cat.value = state.cat;
    el.cat.classList.toggle('has-value', Boolean(state.cat));

    const advCount = (state.region ? 1 : 0) + (state.cat ? 1 : 0);
    el.mobileFilterCount.textContent = String(advCount);
    el.mobileFilterCount.hidden = advCount === 0;
    el.mobileFilterBtn.classList.toggle('has-active', advCount > 0);

    for (const btn of chipBtns) {
      const k = btn.dataset.filter;
      btn.setAttribute('aria-pressed', String(state.filters.has(k)));
    }
    for (const btn of viewBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.view === state.view));
    }
    el.calToggle.setAttribute('aria-expanded', String(state.calOpen));
  }

  function render() {
    const basePool = upcomingShows.filter(matchesBaseFilters);
    const filtered = basePool.filter((s) => Array.from(state.filters).every((k) => matchesChip(s, k)));
    lastFiltered = filtered;

    renderChipCounts(basePool);
    renderHeaderMeta(filtered.length);
    renderActiveBar(filtered.length);
    // Keep calendar reflecting all non-day filters so switching days inside the calendar feels effortless.
    const calPool = state.day
      ? upcomingShows.filter((s) => {
          const prevDay = state.day;
          state.day = '';
          const ok = matchesBaseFilters(s) && Array.from(state.filters).every((k) => matchesChip(s, k));
          state.day = prevDay;
          return ok;
        })
      : filtered;
    renderCalendar(calPool);

    const grouped = groupByMonth(filtered);
    renderMonthNav(grouped.map(([k]) => k).filter((k) => k !== 'tbd'));

    if (!filtered.length) {
      el.feed.innerHTML = '';
      el.emptyState.hidden = false;
    } else {
      el.emptyState.hidden = true;
      el.feed.innerHTML = grouped.map(([monthKey, items]) => {
        const heading = formatMonthLabel(monthKey);
        const body = state.view === 'list'
          ? `<div class="days-list">${groupByDay(items).map(([, dayItems]) => {
              const first = dayItems[0];
              const dayLabel = first.date ? formatDayHeading(first.date, first.endDate) : (first.dateLabel || 'תאריך לא צוין');
              const rel = getRelativeBadge(first);
              const count = dayItems.length > 1 ? `<span class="day-count">${dayItems.length} אירועים</span>` : '';
              return `
                <div class="day-group"${first.date ? ` data-day-group="${esc(first.date)}"` : ''}>
                  <div class="day-head">
                    <span>${esc(dayLabel)}</span>
                    ${rel ? `<span class="badge badge-rel${rel.soon ? ' is-soon' : ''}">${esc(rel.text)}</span>` : ''}
                    ${count}
                  </div>
                  <div class="day-rows">${dayItems.map((s) => renderListRow(s, false)).join('')}</div>
                </div>`;
            }).join('')}</div>`
          : `<div class="cards-grid">${items.map((s) => renderGridCard(s, false)).join('')}</div>`;

        return `
          <section class="month" id="m-${esc(monthKey)}" data-month="${esc(monthKey)}">
            <div class="month-head">
              <h2>${esc(heading)}</h2>
              <span class="month-count">${formatCountLabel(items.length)}</span>
            </div>
            ${body}
          </section>`;
      }).join('');
    }

    el.feed.setAttribute('aria-busy', 'false');
    renderFooterExports(filtered);
    writeUrlState();
    updateScrollSpy();
  }

  /* ---------- Theme ---------- */
  function isEffectiveDark() {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark') return true;
    if (attr === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function updateThemeUi() {
    const dark = isEffectiveDark();
    el.themeIcon.innerHTML = `<use href="#i-${dark ? 'sun' : 'moon'}" />`;
    el.themeToggle.setAttribute('aria-label', dark ? 'עבור למצב בהיר' : 'עבור למצב כהה');
    el.themeToggle.title = dark ? 'מצב בהיר' : 'מצב כהה';
    if (el.themeMeta) el.themeMeta.setAttribute('content', dark ? '#161020' : '#1f1434');
  }

  function toggleTheme() {
    const next = isEffectiveDark() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(STORAGE_THEME, next); } catch {}
    updateThemeUi();
  }

  /* ---------- Toolbar Height & Scroll Spy ---------- */
  function updateToolbarHeight() {
    if (!el.toolbar) return;
    const h = Math.ceil(el.toolbar.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--toolbar-h', `${h}px`);
  }

  function updateScrollSpy() {
    const sections = Array.from(el.feed.querySelectorAll('.month[data-month]'));
    if (!sections.length) return;
    const toolbarH = el.toolbar.getBoundingClientRect().height;
    const anchorY = toolbarH + 40;
    let activeKey = sections[0].dataset.month;
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= anchorY) {
        activeKey = sec.dataset.month;
      } else {
        break;
      }
    }
    for (const link of document.querySelectorAll('.month-nav a[data-month]')) {
      if (link.dataset.month === activeKey) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function onScroll() {
    const y = window.scrollY;
    const headerBottom = el.header.offsetTop + el.header.offsetHeight;
    el.toolbar.classList.toggle('is-stuck', y > headerBottom - 4);

    if (window.innerWidth < 740) {
      const goingDown = y > lastScrollY + 6;
      const goingUp = y < lastScrollY - 6;
      if (goingDown && y > headerBottom + 48) {
        el.toolbar.classList.add('is-folded');
      } else if (goingUp || y <= headerBottom + 10) {
        el.toolbar.classList.remove('is-folded');
      }
    } else {
      el.toolbar.classList.remove('is-folded');
    }
    lastScrollY = y;

    if (!scrollSpyTicking) {
      scrollSpyTicking = true;
      requestAnimationFrame(() => {
        updateScrollSpy();
        scrollSpyTicking = false;
      });
    }
  }

  function closeAllPopovers(except = null) {
    for (const pop of document.querySelectorAll('.popover-wrap[open]')) {
      if (pop !== except) pop.removeAttribute('open');
    }
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    el.q.addEventListener('input', () => {
      state.q = el.q.value.trim();
      el.qClear.hidden = !state.q;
      render();
    });

    el.qClear.addEventListener('click', () => {
      state.q = '';
      el.q.value = '';
      el.qClear.hidden = true;
      el.q.focus();
      render();
    });

    el.region.addEventListener('change', () => {
      state.region = el.region.value;
      syncControlsToState();
      render();
    });

    el.cat.addEventListener('change', () => {
      state.cat = el.cat.value;
      syncControlsToState();
      render();
    });

    el.mobileFilterBtn.addEventListener('click', () => {
      const open = el.selectsWrap.classList.toggle('is-open');
      el.mobileFilterBtn.setAttribute('aria-expanded', String(open));
      updateToolbarHeight();
    });

    el.chips.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip[data-filter]');
      if (!btn) return;
      const key = btn.dataset.filter;
      if (state.filters.has(key)) state.filters.delete(key);
      else state.filters.add(key);
      syncControlsToState();
      render();
    });

    for (const btn of viewBtns) {
      btn.addEventListener('click', () => {
        const next = btn.dataset.view;
        if (next === state.view) return;
        state.view = next;
        try { localStorage.setItem(STORAGE_VIEW, next); } catch {}
        syncControlsToState();
        render();
      });
    }

    el.calToggle.addEventListener('click', () => {
      state.calOpen = !state.calOpen;
      el.calToggle.setAttribute('aria-expanded', String(state.calOpen));
      renderCalendar(lastFiltered.length || !state.day ? upcomingShows.filter((s) => {
        const prev = state.day;
        state.day = '';
        const ok = matchesBaseFilters(s) && Array.from(state.filters).every((k) => matchesChip(s, k));
        state.day = prev;
        return ok;
      }) : []);
      if (state.calOpen) {
        el.calPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    el.calPanel.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cal-day]');
      if (!btn) return;
      const day = btn.dataset.calDay;
      state.day = state.day === day ? '' : day;
      render();
      if (state.day) {
        const target = el.feed.querySelector(`[data-day="${state.day}"], [data-day-group="${state.day}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          target.classList.remove('is-highlight');
          void target.offsetWidth;
          target.classList.add('is-highlight');
        }
      }
    });

    el.activeBar.addEventListener('click', (e) => {
      if (e.target.closest('#active-reset')) {
        resetAllFilters();
        return;
      }
      const pill = e.target.closest('.active-pill');
      if (!pill) return;
      const { removeType, removeVal } = pill.dataset;
      if (removeType === 'q') state.q = '';
      else if (removeType === 'artist') state.artist = '';
      else if (removeType === 'day') state.day = '';
      else if (removeType === 'region') state.region = '';
      else if (removeType === 'cat') state.cat = '';
      else if (removeType === 'filter') state.filters.delete(removeVal);
      syncControlsToState();
      render();
    });

    el.emptyReset.addEventListener('click', resetAllFilters);
    el.errorRetry.addEventListener('click', loadShows);
    el.themeToggle.addEventListener('click', toggleTheme);

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', updateThemeUi);
    }

    // Delegated card interactions (month jump, artist click, save/going, ICS, copy, native share)
    document.addEventListener('click', async (e) => {
      const monthLink = e.target.closest('.month-nav a[data-month]');
      if (monthLink) {
        const target = document.getElementById(`m-${monthLink.dataset.month}`);
        if (target) {
          e.preventDefault();
          el.toolbar.classList.remove('is-folded');
          el.selectsWrap.classList.remove('is-open');
          el.mobileFilterBtn.setAttribute('aria-expanded', 'false');
          updateToolbarHeight();
          const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        }
        return;
      }

      const artistBtn = e.target.closest('[data-artist]');
      if (artistBtn) {
        const name = artistBtn.dataset.artist;
        state.artist = normalizeHe(state.artist) === normalizeHe(name) ? '' : name;
        syncControlsToState();
        render();
        window.scrollTo({ top: Math.min(window.scrollY, el.header.offsetHeight), behavior: 'smooth' });
        return;
      }

      const saveBtn = e.target.closest('[data-save]');
      if (saveBtn) {
        const { save, id } = saveBtn.dataset;
        if (savedMap[id] === save) {
          delete savedMap[id];
          showToast('הוסר מהשמורים');
        } else {
          savedMap[id] = save;
          showToast(save === 'going' ? 'סומן: הולך להופעה!' : 'נשמר ב״מעניין אותי״');
        }
        saveJson(STORAGE_SAVED, savedMap);
        render();
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        const { action, id } = actionBtn.dataset;
        const show = allShows.find((s) => s.id === id);
        if (!show) return;
        closeAllPopovers();
        if (action === 'ics') downloadIcs([show], `${show.id}.ics`);
        else if (action === 'copy') await copyShowText(show);
        return;
      }

      // Intercept share summary for Web Share API on capable touch/mobile devices
      const shareSummary = e.target.closest('.popover-wrap[data-popover="share"] > summary');
      if (shareSummary && navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        e.preventDefault();
        const wrap = shareSummary.parentElement;
        const show = allShows.find((s) => s.id === wrap.dataset.id);
        if (!show) return;
        try {
          await navigator.share({
            title: show.title,
            text: buildShareText(show),
            url: safeUrl(show.ticketUrl) || SITE_URL
          });
        } catch (err) {
          if (err?.name !== 'AbortError') {
            wrap.setAttribute('open', '');
          }
        }
        return;
      }

      if (!e.target.closest('.popover-wrap')) {
        closeAllPopovers();
      }
    });

    // Keep single popover open & lift parent card stacking order
    document.addEventListener('toggle', (e) => {
      const pop = e.target;
      if (!(pop instanceof HTMLDetailsElement) || !pop.classList.contains('popover-wrap')) return;
      const card = pop.closest('.card, .row-card');
      if (pop.open) {
        closeAllPopovers(pop);
        if (card) card.classList.add('has-open-menu');
      } else if (card && !card.querySelector('.popover-wrap[open]')) {
        card.classList.remove('has-open-menu');
      }
    }, true);

    // Keyboard shortcuts: '/' focuses search, 'Escape' closes popovers or clears focused search
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const openPop = document.querySelector('.popover-wrap[open]');
        if (openPop) {
          openPop.removeAttribute('open');
          openPop.querySelector('summary')?.focus();
          return;
        }
        if (document.activeElement === el.q && state.q) {
          state.q = '';
          el.q.value = '';
          el.qClear.hidden = true;
          render();
        }
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = document.activeElement?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          el.q.focus();
        }
      }
    });

    el.exportVisible.addEventListener('click', () => {
      downloadIcs(lastFiltered, hasAnyFilter() ? 'upcoming-shows-filtered.ics' : 'upcoming-shows.ics');
    });

    el.exportSaved.addEventListener('click', () => {
      const saved = upcomingShows.filter((s) => savedMap[s.id]);
      downloadIcs(saved, 'upcoming-shows-saved.ics');
    });

    if ('ResizeObserver' in window) {
      new ResizeObserver(updateToolbarHeight).observe(el.toolbar);
    }
    window.addEventListener('resize', updateToolbarHeight);
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- Bootstrap ---------- */
  async function loadShows() {
    el.errorState.hidden = true;
    el.feed.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      meta = data || {};
      todayIso = getTodayIso();

      allShows = (Array.isArray(data.shows) ? data.shows : [])
        .map(enrichShow)
        .sort((a, b) => a._sortKey.localeCompare(b._sortKey));

      upcomingShows = allShows.filter((s) => !isPastShow(s));
      pastShows = allShows.filter(isPastShow);

      if (meta.sourceNote) {
        el.footerSource.innerHTML = `<b>איך הרשימה נבנית:</b> ${esc(meta.sourceNote)}`;
      }
      if (meta.disclaimer) {
        el.footerDisclaimer.textContent = meta.disclaimer;
      }

      populateSelects();
      syncControlsToState();
      renderArchive();
      render();
      updateToolbarHeight();
    } catch (err) {
      el.feed.innerHTML = '';
      el.feed.setAttribute('aria-busy', 'false');
      el.errorMsg.textContent = `שגיאה בטעינת הנתונים (${err?.message || 'לא ידוע'}).`;
      el.errorState.hidden = false;
      el.headMeta.innerHTML = '<span class="meta-stat">לא ניתן לטעון נתונים</span>';
    }
  }

  function registerSw() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  readUrlState();
  updateThemeUi();
  syncControlsToState();
  bindEvents();
  updateToolbarHeight();
  loadShows();
  registerSw();
})();
