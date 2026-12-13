/**
 * Recite — Client half.
 *
 * A sidebar entry opens a panel that lists due articles, takes a written recall,
 * and shows the fit report the Host computed. All state lives on the Host.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-recite',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const { useState, useEffect, useRef, useCallback } = React;

    /* ------------------------------------------------------------------ *
     * Local store shared by the sidebar entry and the overlay panel
     * ------------------------------------------------------------------ */
    function createStore() {
      let state = { open: false, due: 0 };
      const subs = new Set();
      return {
        get: () => state,
        set(patch) {
          state = { ...state, ...patch };
          subs.forEach((fn) => fn());
        },
        sub(fn) {
          subs.add(fn);
          return () => subs.delete(fn);
        }
      };
    }
    const ui = createStore();

    function useUi() {
      const [, force] = useState(0);
      useEffect(() => ui.sub(() => force((n) => n + 1)), []);
      return ui.get();
    }

    /* ------------------------------------------------------------------ *
     * i18n
     * ------------------------------------------------------------------ */
    const ZH = {
      title: '默写',
      subtitle: '记忆曲线 · 默写 · 拟合度',
      entry: 'Recite',
      dueBadge: '篇到期',
      close: '关闭',
      tabToday: '今日',
      tabLibrary: '文章库',
      tabHistory: '记录',
      tabSettings: '设置',
      loading: '加载中…',
      loadFailed: '读取数据失败',
      retry: '重试',
      dueNow: '现在该默写',
      dueEmpty: '现在没有到期的文章。',
      upcoming: '接下来 7 天',
      statsDue: '待复习',
      statsToday: '今日已默写',
      statsStreak: '连续打卡',
      statsAvg: '平均拟合度',
      start: '开始默写',
      practiceTitle: '默写',
      practiceHint: '凭记忆默写全文。标点、空格随意，系统按字词比对。',
      writePlaceholder: '在这里默写…',
      submit: '提交检查',
      cancel: '放弃',
      elapsed: '用时',
      written: '已写',
      chars: '字',
      emptyText: '先写点内容再提交',
      reportTitle: '拟合度报告',
      score: '拟合度',
      charF1: '字符拟合',
      wordF1: '用词贴合',
      sentRecall: '句子召回',
      clauseRecall: '分句覆盖',
      missed: '没写出来的分句',
      extra: '原文没有的内容',
      diff: '逐字对照',
      original: '原文',
      yours: '你的默写',
      diffHint: '红色是漏掉或写错的部分，绿色是你多写的部分。',
      nextReview: '下次复习',
      again: '再默写一次',
      done: '返回今日',
      libraryAdd: '新增文章',
      titleField: '标题',
      contentField: '正文',
      tagsField: '标签（逗号分隔）',
      add: '添加',
      articleEmpty: '还没有文章。把要背的课文粘进来，它会按 1/2/4/7/15/30/60/120 天提醒你。',
      delete: '删除',
      edit: '编辑',
      confirmDelete: '删除这篇文章？历史记录会保留。',
      stage: '档位',
      lastScore: '上次',
      never: '未默写',
      historyEmpty: '还没有默写记录。',
      time: '时间',
      article: '文章',
      interval: '间隔（天）',
      intervalHint: '用逗号分隔，例如 1, 3, 7, 21',
      dailyGoal: '每日目标',
      strict: '标点空格也算差异',
      save: '保存',
      saved: '已保存',
      settingsHint: '≥90% 升一档，70–89% 留档，50–69% 降档减半，<50% 回第 1 档 6 小时后再来。',
      statePath: '数据文件',
      dueSuffix: '篇到期',
      overdue: '逾期',
      todayLabel: '今天',
      tomorrow: '明天',
      daysLater: '天后',
      minutesLater: '分钟后',
      hoursLater: '小时后',
      writeNow: '现在默写'
    };

    const EN = {
      title: 'Recite',
      subtitle: 'Spaced recall · dictation · fit score',
      entry: 'Recite',
      dueBadge: 'due',
      close: 'Close',
      tabToday: 'Today',
      tabLibrary: 'Library',
      tabHistory: 'History',
      tabSettings: 'Settings',
      loading: 'Loading…',
      loadFailed: 'Could not load data',
      retry: 'Retry',
      dueNow: 'Due now',
      dueEmpty: 'Nothing is due right now.',
      upcoming: 'Next 7 days',
      statsDue: 'Due',
      statsToday: 'Done today',
      statsStreak: 'Streak',
      statsAvg: 'Avg fit',
      start: 'Recall',
      practiceTitle: 'Recall',
      practiceHint: 'Write the text from memory. Punctuation and spacing are ignored.',
      writePlaceholder: 'Write it here…',
      submit: 'Check',
      cancel: 'Discard',
      elapsed: 'Elapsed',
      written: 'Written',
      chars: 'chars',
      emptyText: 'Write something first',
      reportTitle: 'Fit report',
      score: 'Fit',
      charF1: 'Character fit',
      wordF1: 'Word fit',
      sentRecall: 'Sentence recall',
      clauseRecall: 'Clause coverage',
      missed: 'Missed clauses',
      extra: 'Not in the original',
      diff: 'Line-by-line diff',
      original: 'Original',
      yours: 'Your recall',
      diffHint: 'Red: missed or wrong. Green: added by you.',
      nextReview: 'Next review',
      again: 'Recall again',
      done: 'Back to today',
      libraryAdd: 'New article',
      titleField: 'Title',
      contentField: 'Text',
      tagsField: 'Tags (comma separated)',
      add: 'Add',
      articleEmpty: 'No articles yet. Paste a text and it will be recalled on a 1/2/4/7/15/30/60/120-day ladder.',
      delete: 'Delete',
      edit: 'Edit',
      confirmDelete: 'Delete this article? History stays.',
      stage: 'rung',
      lastScore: 'Last',
      never: 'Never',
      historyEmpty: 'No recall attempts yet.',
      time: 'Time',
      article: 'Article',
      interval: 'Intervals (days)',
      intervalHint: 'Comma separated, e.g. 1, 3, 7, 21',
      dailyGoal: 'Daily goal',
      strict: 'Score punctuation and spacing',
      save: 'Save',
      saved: 'Saved',
      settingsHint: '≥90% moves up a rung, 70–89% stays, 50–69% steps back, <50% restarts in 6 hours.',
      statePath: 'State file',
      dueSuffix: 'due',
      overdue: 'Overdue',
      todayLabel: 'Today',
      tomorrow: 'Tomorrow',
      daysLater: 'd',
      minutesLater: 'min',
      hoursLater: 'h',
      writeNow: 'Recall now'
    };

    let t = (key) => ZH[key] || key;

    /* ------------------------------------------------------------------ *
     * Styles
     * ------------------------------------------------------------------ */
    const CSS = `
.rc-mask{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px;background:color-mix(in srgb,var(--dsw-alias-bg-base,#111) 62%,transparent);backdrop-filter:blur(3px);}
.rc-panel{width:min(1040px,94vw);height:min(88vh,900px);display:flex;flex-direction:column;background:var(--dsw-alias-bg-layer-1,#1b1d23);border:1px solid var(--dsw-alias-border-l1,#333);border-radius:16px;box-shadow:0 30px 80px rgba(0,0,0,.45);overflow:hidden;color:var(--dsw-alias-label-primary,#eee);font-size:14px;line-height:1.6;}
.rc-head{display:flex;align-items:center;gap:12px;padding:16px 20px 0;}
.rc-head h2{margin:0;font-size:17px;font-weight:600;}
.rc-head .rc-sub{color:var(--dsw-alias-label-secondary,#999);font-size:12px;}
.rc-spacer{flex:1;}
.rc-x{border:1px solid var(--dsw-alias-border-l1,#333);background:transparent;color:var(--dsw-alias-label-secondary,#999);border-radius:8px;padding:4px 10px;cursor:pointer;}
.rc-x:hover{color:var(--dsw-alias-label-primary,#eee);}
.rc-tabs{display:flex;gap:4px;padding:12px 20px 10px;border-bottom:1px solid var(--dsw-alias-border-l1,#2a2c33);}
.rc-tab{border:none;background:transparent;color:var(--dsw-alias-label-secondary,#999);padding:6px 12px;border-radius:8px;cursor:pointer;font-size:13px;}
.rc-tab:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#fff) 6%,transparent);}
.rc-tab.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#6b7cff) 18%,transparent);color:var(--dsw-alias-label-primary,#fff);}
.rc-body{flex:1;overflow:auto;padding:18px 20px 22px;}
.rc-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;}
.rc-card{border:1px solid var(--dsw-alias-border-l1,#333);border-radius:12px;padding:10px 14px;background:var(--dsw-alias-bg-layer-2,#20232b);}
.rc-card .k{font-size:12px;color:var(--dsw-alias-label-secondary,#999);}
.rc-card .v{font-size:22px;font-weight:600;margin-top:2px;}
.rc-sec{display:flex;align-items:center;gap:10px;margin:16px 0 10px;font-size:13px;font-weight:600;}
.rc-sec .n{color:var(--dsw-alias-label-secondary,#999);font-weight:400;font-size:12px;}
.rc-sec .ln{flex:1;height:1px;background:var(--dsw-alias-border-l1,#2a2c33);}
.rc-row{border:1px solid var(--dsw-alias-border-l1,#333);border-radius:12px;padding:12px 14px;margin-bottom:8px;display:flex;align-items:center;gap:12px;background:var(--dsw-alias-bg-layer-2,#20232b);}
.rc-row.over{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f55) 55%,var(--dsw-alias-border-l1,#333));}
.rc-row .t{flex:1;min-width:0;}
.rc-row .t b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rc-row .t span{font-size:12px;color:var(--dsw-alias-label-secondary,#999);}
.rc-pill{font-size:11px;border-radius:99px;padding:2px 9px;border:1px solid var(--dsw-alias-border-l1,#333);color:var(--dsw-alias-label-secondary,#999);white-space:nowrap;}
.rc-pill.bad{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f55) 22%,transparent);color:var(--dsw-alias-state-error-primary,#f88);}
.rc-pill.warn{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#fa3) 20%,transparent);color:var(--dsw-alias-state-warn-primary,#fc8);}
.rc-btn{border:1px solid var(--dsw-alias-border-l1,#333);background:var(--dsw-alias-bg-layer-2,#252830);color:var(--dsw-alias-label-primary,#eee);border-radius:9px;padding:6px 13px;cursor:pointer;font-size:13px;white-space:nowrap;}
.rc-btn:hover{border-color:var(--dsw-alias-border-l2,#555);}
.rc-btn.primary{border-color:transparent;background:var(--dsw-alias-brand-primary,#6b7cff);color:#fff;font-weight:600;}
.rc-btn.primary:hover{filter:brightness(1.08);}
.rc-btn.ghost{background:transparent;}
.rc-btn.danger{color:var(--dsw-alias-state-error-primary,#f77);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f77) 40%,transparent);background:transparent;}
.rc-btn:disabled{opacity:.45;cursor:not-allowed;}
.rc-empty{border:1px dashed var(--dsw-alias-border-l2,#444);border-radius:12px;padding:36px 18px;text-align:center;color:var(--dsw-alias-label-secondary,#999);}
.rc-input,.rc-area{width:100%;box-sizing:border-box;background:var(--dsw-alias-bg-base,#15171c);border:1px solid var(--dsw-alias-border-l1,#333);border-radius:10px;color:var(--dsw-alias-label-primary,#eee);padding:9px 12px;font:inherit;outline:none;}
.rc-input:focus,.rc-area:focus{border-color:var(--dsw-alias-brand-primary,#6b7cff);}
.rc-area{min-height:300px;line-height:1.85;resize:vertical;}
.rc-form{margin-bottom:14px;}
.rc-label{display:block;font-size:12px;color:var(--dsw-alias-label-secondary,#999);margin-bottom:5px;}
.rc-line{display:flex;gap:10px;align-items:center;flex-wrap:wrap;}
.rc-foot{display:flex;align-items:center;gap:10px;margin-top:12px;font-size:12px;color:var(--dsw-alias-label-secondary,#999);}
.rc-score{display:grid;grid-template-columns:150px 1fr;gap:22px;align-items:center;margin-bottom:16px;}
.rc-ring{width:132px;height:132px;border-radius:50%;display:grid;place-items:center;position:relative;background:conic-gradient(var(--rc-tone,#6b7cff) calc(var(--rc-p,0)*1%),var(--dsw-alias-bg-layer-2,#242730) 0);}
.rc-ring::after{content:"";position:absolute;inset:11px;border-radius:50%;background:var(--dsw-alias-bg-layer-1,#1b1d23);}
.rc-ring b{position:relative;z-index:1;font-size:32px;}
.rc-ring b i{font-style:normal;font-size:14px;color:var(--dsw-alias-label-secondary,#999);margin-left:2px;}
.rc-metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px 22px;}
.rc-metric .m{display:flex;justify-content:space-between;font-size:12px;color:var(--dsw-alias-label-secondary,#999);margin-bottom:4px;}
.rc-metric .m b{color:var(--dsw-alias-label-primary,#eee);}
.rc-track{height:7px;border-radius:99px;background:var(--dsw-alias-bg-layer-2,#2a2d35);overflow:hidden;}
.rc-track i{display:block;height:100%;border-radius:99px;background:var(--dsw-alias-brand-primary,#6b7cff);}
.rc-track i.s{background:var(--dsw-alias-state-success-primary,#3c4);}
.rc-track i.e{background:var(--dsw-alias-state-error-primary,#f55);}
.rc-next{border-radius:10px;padding:10px 14px;margin:12px 0;background:color-mix(in srgb,var(--dsw-alias-brand-primary,#6b7cff) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary,#6b7cff) 25%,transparent);font-size:13px;}
.rc-miss{border-radius:10px;padding:9px 12px;margin-bottom:6px;font-size:13px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#fa3) 8%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary,#fa3) 22%,transparent);display:flex;gap:10px;}
.rc-miss .s{margin-left:auto;color:var(--dsw-alias-label-secondary,#999);font-size:12px;white-space:nowrap;}
.rc-diff{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.rc-pane{border:1px solid var(--dsw-alias-border-l1,#333);border-radius:10px;overflow:hidden;background:var(--dsw-alias-bg-layer-2,#20232b);}
.rc-pane .ph{padding:6px 12px;font-size:12px;color:var(--dsw-alias-label-secondary,#999);border-bottom:1px solid var(--dsw-alias-border-l1,#333);}
.rc-pane .bx{padding:10px 12px;max-height:260px;overflow:auto;white-space:pre-wrap;line-height:1.9;font-size:13px;}
.rc-del{color:var(--dsw-alias-state-error-primary,#f88);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f55) 16%,transparent);text-decoration:line-through;border-radius:3px;}
.rc-ins{color:var(--dsw-alias-state-success-primary,#7d7);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#3c4) 16%,transparent);border-radius:3px;}
.rc-entry{display:inline-flex;align-items:center;gap:7px;border:none;background:transparent;color:inherit;padding:6px 8px;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;}
.rc-entry:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#fff) 7%,transparent);}
.rc-badge{font-size:10px;font-weight:700;border-radius:99px;padding:1px 6px;background:var(--dsw-alias-state-error-primary,#f55);color:#fff;}
.rc-badge.zero{background:var(--dsw-alias-bg-layer-2,#333);color:var(--dsw-alias-label-secondary,#999);}
.rc-err{margin:10px 0;padding:10px 12px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f55) 12%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary,#f55) 30%,transparent);font-size:13px;}
.rc-muted{color:var(--dsw-alias-label-secondary,#999);font-size:12px;}
.rc-hist{width:100%;border-collapse:collapse;font-size:13px;}
.rc-hist th{text-align:left;font-weight:500;color:var(--dsw-alias-label-secondary,#999);font-size:12px;padding:8px;border-bottom:1px solid var(--dsw-alias-border-l1,#333);}
.rc-hist td{padding:8px;border-bottom:1px solid var(--dsw-alias-border-l1,#2a2c33);}
@media (max-width:760px){.rc-cards{grid-template-columns:1fr 1fr}.rc-diff{grid-template-columns:1fr}.rc-score{grid-template-columns:1fr}.rc-metrics{grid-template-columns:1fr}}
`;

    /* ------------------------------------------------------------------ *
     * API helpers
     * ------------------------------------------------------------------ */
    async function api(route, body) {
      const init = body
        ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
        : {};
      const res = await fetch('/recite/api/' + route, init);
      let data = null;
      try { data = await res.json(); } catch { data = null; }
      if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status));
      return data;
    }

    function fmtClock(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }

    function dueText(iso) {
      const diff = new Date(iso).getTime() - Date.now();
      if (diff <= 0) {
        const over = -diff;
        const d = Math.floor(over / 86400000);
        if (d >= 1) return (t('overdue') || 'Overdue') + ' ' + d + t('daysLater');
        const hrs = Math.max(1, Math.floor(over / 3600000));
        return (t('overdue') || 'Overdue') + ' ' + hrs + t('hoursLater');
      }
      if (diff < 3600000) return Math.max(1, Math.round(diff / 60000)) + ' ' + t('minutesLater');
      if (diff < 86400000) return Math.round(diff / 3600000) + ' ' + t('hoursLater');
      const d = Math.round(diff / 86400000);
      if (d === 1) return t('tomorrow');
      return d + ' ' + t('daysLater');
    }

    function fmtDate(iso) {
      const d = new Date(iso);
      const p = (n) => String(n).padStart(2, '0');
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }

    function tone(score) {
      if (score >= 90) return 'var(--dsw-alias-state-success-primary,#3c4)';
      if (score >= 70) return 'var(--dsw-alias-state-warn-primary,#fa3)';
      return 'var(--dsw-alias-state-error-primary,#f55)';
    }

    /* ------------------------------------------------------------------ *
     * Small view pieces
     * ------------------------------------------------------------------ */
    function Btn(props) {
      return h('button', {
        className: 'rc-btn' + (props.kind ? ' ' + props.kind : ''),
        onClick: props.onClick,
        disabled: props.disabled,
        type: 'button'
      }, props.children);
    }

    function Stat(props) {
      return h('div', { className: 'rc-card' },
        h('div', { className: 'k' }, props.label),
        h('div', { className: 'v' }, props.value));
    }

    function Metric(props) {
      const pct = Math.max(0, Math.min(100, Math.round((props.value || 0) * 100)));
      const cls = pct >= 80 ? 's' : (pct < 50 ? 'e' : '');
      return h('div', { className: 'rc-metric' },
        h('div', { className: 'm' }, h('span', null, props.label), h('b', null, pct + '%')),
        h('div', { className: 'rc-track' }, h('i', { className: cls, style: { width: pct + '%' } })));
    }

    function scoreText(score) {
      if (score >= 99) return ZH['过目成诵'] || 'Flawless';
      if (score >= 95) return '非常扎实';
      if (score >= 85) return '基本掌握';
      if (score >= 70) return '及格线';
      if (score >= 55) return '记忆模糊';
      return '几乎没记住';
    }

    function diffPane(ops, side) {
      if (!ops) return null;
      return ops.map((op, i) => {
        if (op.t === 'eq') return h('span', { key: i }, op.text);
        if (side === 'orig' && op.t === 'del') return h('span', { key: i, className: 'rc-del' }, op.text);
        if (side === 'typed' && op.t === 'ins') return h('span', { key: i, className: 'rc-ins' }, op.text);
        return null;
      });
    }

    /* ------------------------------------------------------------------ *
     * Sidebar entry
     * ------------------------------------------------------------------ */
    function Entry() {
      const u = useUi();
      useEffect(() => {
        let alive = true;
        const poll = () => {
          if (ui.get().open) return;
          api('state').then((d) => { if (alive) ui.set({ due: d.due ? d.due.length : 0 }); }).catch(() => {});
        };
        poll();
        const id = setInterval(poll, 120000);
        return () => { alive = false; clearInterval(id); };
      }, []);
      return h('button', {
        className: 'rc-entry',
        type: 'button',
        title: t('title') + ' · ' + t('subtitle'),
        onClick: () => ui.set({ open: true })
      },
      h('span', { style: { fontSize: '15px', lineHeight: 1 } }, '⟲'),
      h('span', null, t('entry')),
      h('span', { className: 'rc-badge' + (u.due ? '' : ' zero') }, String(u.due || 0)));
    }

    /* ------------------------------------------------------------------ *
     * Panel
     * ------------------------------------------------------------------ */
    function Panel() {
      const [tab, setTab] = useState('today');
      const [data, setData] = useState(null);
      const [err, setErr] = useState('');
      const [practice, setPractice] = useState(null);
      const [report, setReport] = useState(null);
      const [text, setText] = useState('');
      const [startedAt, setStartedAt] = useState(0);
      const [now, setNow] = useState(Date.now());
      const areaRef = useRef(null);

      const load = useCallback(async () => {
        try {
          const d = await api('state');
          setData(d);
          setErr('');
        } catch (e) {
          setErr(String(e.message || e));
        }
      }, []);

      useEffect(() => { load(); }, [load]);
      useEffect(() => {
        if (!practice) return undefined;
        const id = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(id);
      }, [practice]);

      const startRecall = async (id) => {
        try {
          const d = await api('article?id=' + encodeURIComponent(id));
          setReport(null);
          setPractice({ id: d.article.id, title: d.article.title, meta: d.article });
          setText('');
          setStartedAt(Date.now());
          setNow(Date.now());
          setTab('today');
          setTimeout(() => areaRef.current && areaRef.current.focus(), 30);
        } catch (e) {
          setErr(String(e.message || e));
        }
      };

      const submit = async () => {
        if (!text.trim()) { setErr(t('emptyText')); return; }
        try {
          const d = await api('check', {
            id: practice.id,
            text,
            durationSec: Math.round((Date.now() - startedAt) / 1000)
          });
          setReport(d);
          setPractice(null);
          setErr('');
          load();
        } catch (e) {
          setErr(String(e.message || e));
        }
      };

      const addArticle = async (form) => {
        try {
          await api('add', form);
          await load();
          setErr('');
          return true;
        } catch (e) {
          setErr(String(e.message || e));
          return false;
        }
      };

      const removeArticle = async (id) => {
        if (!window.confirm(t('confirmDelete'))) return;
        try { await api('remove', { id }); await load(); } catch (e) { setErr(String(e.message || e)); }
      };

      let body;
      if (practice) {
        body = h('div', null,
          h('div', { className: 'rc-sec' }, h('span', null, practice.title),
            h('span', { className: 'ln' }),
            h('span', { className: 'rc-muted' }, t('elapsed') + ' ' + fmtClock((now - startedAt) / 1000))),
          h('div', { className: 'rc-muted', style: { marginBottom: '8px' } }, t('practiceHint')),
          h('textarea', {
            className: 'rc-area',
            ref: areaRef,
            value: text,
            placeholder: t('writePlaceholder'),
            onChange: (e) => setText(e.target.value)
          }),
          h('div', { className: 'rc-foot' },
            h('span', null, t('written') + ' ' + Array.from(text.replace(/\s+/g, '')).length + ' ' + t('chars')),
            h('span', { className: 'rc-spacer', style: { flex: 1 } }),
            h(Btn, { kind: 'ghost', onClick: () => { setPractice(null); setText(''); } }, t('cancel')),
            h(Btn, { kind: 'primary', onClick: submit, disabled: !text.trim() }, t('submit'))));
      } else if (report) {
        const toneColor = tone(report.score);
        body = h('div', null,
          h('div', { className: 'rc-score' },
            h('div', { className: 'rc-ring', style: { '--rc-p': report.score, '--rc-tone': toneColor } },
              h('b', null, String(report.score), h('i', null, '%'))),
            h('div', null,
              h('div', { style: { fontSize: '16px', fontWeight: 600, color: toneColor, marginBottom: '2px' } }, scoreText(report.score)),
              h('div', { className: 'rc-muted', style: { marginBottom: '10px' } },
                (report.article ? report.article.title : '') + ' · ' + report.counts.origLen + ' / ' + report.counts.typedLen + ' ' + t('chars')),
              h('div', { className: 'rc-metrics' },
                h(Metric, { label: t('charF1'), value: report.metrics.charF1 }),
                h(Metric, { label: t('wordF1'), value: report.metrics.wordF1 }),
                h(Metric, { label: t('sentRecall'), value: report.metrics.sentRecall }),
                h(Metric, { label: t('clauseRecall'), value: report.metrics.clauseRecall })))),
          h('div', { className: 'rc-next' },
            t('nextReview') + '：' + dueText(report.schedule.dueAt) + '（' +
            (report.schedule.action === 'up' ? '进阶到第 ' + (report.schedule.stage + 1) + ' 档'
              : report.schedule.action === 'stay' ? '保持第 ' + (report.schedule.stage + 1) + ' 档'
                : report.schedule.action === 'shrink' ? '退到第 ' + (report.schedule.stage + 1) + ' 档'
                  : '回到第 1 档，6 小时后再来') + '）'),
          report.missingClauses && report.missingClauses.length
            ? h('div', null,
              h('div', { className: 'rc-sec' }, h('span', null, t('missed')), h('span', { className: 'n' }, report.missingClauses.length), h('span', { className: 'ln' })),
              report.missingClauses.map((c, i) => h('div', { className: 'rc-miss', key: i },
                h('span', null, c.text),
                h('span', { className: 's' }, Math.round(c.sim * 100) + '%'))))
            : null,
          report.ops
            ? h('div', null,
              h('div', { className: 'rc-sec' }, h('span', null, t('diff')), h('span', { className: 'ln' })),
              h('div', { className: 'rc-diff' },
                h('div', { className: 'rc-pane' },
                  h('div', { className: 'ph' }, t('original')),
                  h('div', { className: 'bx' }, diffPane(report.ops, 'orig'))),
                h('div', { className: 'rc-pane' },
                  h('div', { className: 'ph' }, t('yours')),
                  h('div', { className: 'bx' }, diffPane(report.ops, 'typed')))),
              h('div', { className: 'rc-muted', style: { marginTop: '6px' } }, t('diffHint')))
            : null,
          h('div', { className: 'rc-foot' },
            h(Btn, { onClick: () => { setReport(null); } }, t('done')),
            h(Btn, { kind: 'primary', onClick: () => startRecall(report.article.id) }, t('again'))));
      } else if (tab === 'today') {
        if (!data) body = h('div', { className: 'rc-muted' }, err ? t('loadFailed') + '：' + err : t('loading'));
        else {
          body = h('div', null,
            h('div', { className: 'rc-cards' },
              h(Stat, { label: t('statsDue'), value: data.stats.due }),
              h(Stat, { label: t('statsToday'), value: data.stats.today }),
              h(Stat, { label: t('statsStreak'), value: data.stats.streak }),
              h(Stat, { label: t('statsAvg'), value: data.stats.avg == null ? '—' : data.stats.avg + '%' })),
            h('div', { className: 'rc-sec' }, h('span', null, t('dueNow')), h('span', { className: 'n' }, data.due.length), h('span', { className: 'ln' })),
            data.due.length
              ? data.due.map((a) => h('div', { className: 'rc-row over', key: a.id },
                h('div', { className: 't' },
                  h('b', null, a.title),
                  h('span', null, t('stage') + ' ' + (a.stage + 1) + ' · ' + a.chars + ' ' + t('chars') + ' · ' + t('lastScore') + ' ' + (a.lastScore == null ? t('never') : a.lastScore + '%'))),
                h('span', { className: 'rc-pill bad' }, dueText(a.dueAt)),
                h(Btn, { kind: 'primary', onClick: () => startRecall(a.id) }, t('start'))))
              : h('div', { className: 'rc-empty' }, t('dueEmpty')),
            data.articles.filter((a) => new Date(a.dueAt).getTime() > Date.now()).length
              ? h('div', null,
                h('div', { className: 'rc-sec' }, h('span', null, t('upcoming')), h('span', { className: 'ln' })),
                data.articles.filter((a) => new Date(a.dueAt).getTime() > Date.now()).map((a) => h('div', { className: 'rc-row', key: a.id },
                  h('div', { className: 't' },
                    h('b', null, a.title),
                    h('span', null, t('stage') + ' ' + (a.stage + 1) + ' · ' + a.chars + ' ' + t('chars'))),
                  h('span', { className: 'rc-pill' }, dueText(a.dueAt)),
                  h(Btn, { kind: 'ghost', onClick: () => startRecall(a.id) }, t('start')))))
              : null);
        }
      } else if (tab === 'library') {
        body = h(Library, { data, onAdd: addArticle, onRemove: removeArticle, onStart: startRecall });
      } else if (tab === 'history') {
        body = h(History, null);
      } else {
        body = h(Settings, { data, refresh: load });
      }

      return h('div', { className: 'rc-mask', onMouseDown: (e) => { if (e.target === e.currentTarget) ui.set({ open: false }); } },
        h('div', { className: 'rc-panel' },
          h('div', { className: 'rc-head' },
            h('h2', null, t('title')),
            h('span', { className: 'rc-sub' }, t('subtitle')),
            h('span', { className: 'rc-spacer', style: { flex: 1 } }),
            h('button', { className: 'rc-x', type: 'button', onClick: () => ui.set({ open: false }) }, t('close'))),
          h('div', { className: 'rc-tabs' },
            ['today', 'library', 'history', 'settings'].map((id) => h('button', {
              key: id,
              type: 'button',
              className: 'rc-tab' + (tab === id && !practice && !report ? ' on' : ''),
              onClick: () => { setTab(id); setPractice(null); setReport(null); }
            }, t(id === 'today' ? 'tabToday' : id === 'library' ? 'tabLibrary' : id === 'history' ? 'tabHistory' : 'tabSettings')))),
          h('div', { className: 'rc-body' },
            err ? h('div', { className: 'rc-err' }, err) : null,
            body)));
    }

    /* ------------------------------------------------------------------ *
     * Library tab
     * ------------------------------------------------------------------ */
    function Library(props) {
      const [title, setTitle] = useState('');
      const [content, setContent] = useState('');
      const [tags, setTags] = useState('');
      const [busy, setBusy] = useState(false);
      const [showForm, setShowForm] = useState(false);
      const articles = (props.data && props.data.articles) || [];

      const submit = async () => {
        if (!title.trim() || !content.trim()) return;
        setBusy(true);
        const ok = await props.onAdd({
          title: title.trim(),
          content,
          tags: tags.split(/[,，]/).map((s) => s.trim()).filter(Boolean)
        });
        setBusy(false);
        if (ok) { setTitle(''); setContent(''); setTags(''); setShowForm(false); }
      };

      return h('div', null,
        h('div', { className: 'rc-line', style: { marginBottom: '12px' } },
          h(Btn, { kind: showForm ? 'ghost' : 'primary', onClick: () => setShowForm(!showForm) }, showForm ? t('cancel') : '＋ ' + t('libraryAdd'))),
        showForm
          ? h('div', { className: 'rc-form' },
            h('label', { className: 'rc-label' }, t('titleField')),
            h('input', { className: 'rc-input', value: title, onChange: (e) => setTitle(e.target.value), style: { marginBottom: '10px' } }),
            h('label', { className: 'rc-label' }, t('contentField')),
            h('textarea', { className: 'rc-area', value: content, onChange: (e) => setContent(e.target.value), style: { minHeight: '160px', marginBottom: '10px' } }),
            h('label', { className: 'rc-label' }, t('tagsField')),
            h('input', { className: 'rc-input', value: tags, onChange: (e) => setTags(e.target.value), style: { marginBottom: '10px' } }),
            h(Btn, { kind: 'primary', onClick: submit, disabled: busy || !title.trim() || !content.trim() }, t('add')))
          : null,
        articles.length
          ? articles.map((a) => h('div', { className: 'rc-row', key: a.id },
            h('div', { className: 't' },
              h('b', null, a.title),
              h('span', null, t('stage') + ' ' + (a.stage + 1) + ' · ' + a.chars + ' ' + t('chars') + ' · ' + t('lastScore') + ' ' + (a.lastScore == null ? t('never') : a.lastScore + '%'))),
            h('span', { className: 'rc-pill' + (new Date(a.dueAt).getTime() <= Date.now() ? ' bad' : '') }, dueText(a.dueAt)),
            h(Btn, { kind: 'ghost', onClick: () => props.onStart(a.id) }, t('start')),
            h(Btn, { kind: 'danger', onClick: () => props.onRemove(a.id) }, t('delete'))))
          : h('div', { className: 'rc-empty' }, t('articleEmpty')));
    }

    /* ------------------------------------------------------------------ *
     * History tab
     * ------------------------------------------------------------------ */
    function History() {
      const [rows, setRows] = useState(null);
      useEffect(() => {
        api('history?limit=60').then((d) => setRows(d.sessions || [])).catch(() => setRows([]));
      }, []);
      if (!rows) return h('div', { className: 'rc-muted' }, t('loading'));
      if (!rows.length) return h('div', { className: 'rc-empty' }, t('historyEmpty'));
      return h('table', { className: 'rc-hist' },
        h('thead', null, h('tr', null,
          h('th', null, t('time')), h('th', null, t('article')), h('th', null, t('score')),
          h('th', null, t('elapsed')), h('th', null, t('stage')))),
        h('tbody', null, rows.map((s) => h('tr', { key: s.id },
          h('td', { className: 'rc-muted' }, fmtDate(s.at)),
          h('td', null, s.title),
          h('td', { style: { color: tone(s.score), fontWeight: 600 } }, s.score + '%'),
          h('td', { className: 'rc-muted' }, fmtClock(s.elapsedSec)),
          h('td', { className: 'rc-muted' }, (s.stageBefore + 1) + ' → ' + (s.stageAfter + 1))))));
    }

    /* ------------------------------------------------------------------ *
     * Settings tab
     * ------------------------------------------------------------------ */
    function Settings(props) {
      const settings = (props.data && props.data.settings) || { intervals: [1], dailyGoal: 2, strictPunct: false };
      const [intervals, setIntervals] = useState((settings.intervals || []).join(', '));
      const [goal, setGoal] = useState(String(settings.dailyGoal == null ? 2 : settings.dailyGoal));
      const [strict, setStrict] = useState(!!settings.strictPunct);
      const [saved, setSaved] = useState(false);

      const save = async () => {
        try {
          await api('settings', { intervals, dailyGoal: goal, strictPunct: strict });
          setSaved(true);
          setTimeout(() => setSaved(false), 1500);
          props.refresh();
        } catch (e) {
          window.alert(String(e.message || e));
        }
      };

      return h('div', { style: { maxWidth: '620px' } },
        h('div', { className: 'rc-form' },
          h('label', { className: 'rc-label' }, t('interval')),
          h('input', { className: 'rc-input', value: intervals, onChange: (e) => setIntervals(e.target.value) }),
          h('div', { className: 'rc-muted', style: { marginTop: '4px' } }, t('intervalHint'))),
        h('div', { className: 'rc-form' },
          h('label', { className: 'rc-label' }, t('dailyGoal')),
          h('input', { className: 'rc-input', value: goal, onChange: (e) => setGoal(e.target.value), style: { maxWidth: '120px' } })),
        h('div', { className: 'rc-form rc-line' },
          h('input', { type: 'checkbox', checked: strict, onChange: (e) => setStrict(e.target.checked) }),
          h('span', null, t('strict'))),
        h('div', { className: 'rc-muted', style: { marginBottom: '12px' } }, t('settingsHint')),
        h('div', { className: 'rc-line' },
          h(Btn, { kind: 'primary', onClick: save }, t('save')),
          saved ? h('span', { className: 'rc-muted' }, t('saved')) : null),
        h('div', { className: 'rc-muted', style: { marginTop: '18px', wordBreak: 'break-all' } },
          t('statePath') + '：' + ((props.data && props.data.statePath) || '—')));
    }

    /* ------------------------------------------------------------------ *
     * Client plugin
     * ------------------------------------------------------------------ */
    return {
      inject: ['slots'],
      apply(ctx) {
        const styles = ctx.get('styles');
        if (styles && styles.insert) ctx.effect(() => styles.insert(CSS), 'recite:styles');

        const locale = ctx.get('locale');
        if (locale && locale.register) {
          try {
            locale.register('recite', 'zh', ZH);
            locale.register('recite', 'en', EN);
            const bound = locale.bind('recite');
            if (typeof bound === 'function') t = bound;
          } catch {
            /* fall back to the built-in Chinese dictionary */
          }
        }

        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'recite-entry',
          order: 20
        }, Entry));

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'recite-panel',
          order: 50
        }, function ReciteOverlay() {
          const u = useUi();
          if (!u.open) return null;
          return h(Panel);
        }));
      }
    };
  }
});
