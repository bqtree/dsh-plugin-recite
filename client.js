/**
 * Recite 0.3.0 — Client half.
 *
 * A first-class sidebar panel: the `sidebar.panellist` icon switches the
 * central column to the `main` panel keyed `recite`, exactly like Plugins or
 * Scheduled tasks. Native page layout, host theme tokens, no modal.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-recite',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback } = React;

    let stylesBuiltin = null;
    try { stylesBuiltin = require('styles'); } catch { stylesBuiltin = null; }

    /* ------------------------------------------------------------------ *
     * i18n
     * ------------------------------------------------------------------ */
    const ZH = {
      title: 'Recite',
      subtitle: '记忆曲线 · 默写 · 拟合度',
      nav: 'Recite',
      tabToday: '今日',
      tabLibrary: '文章库',
      tabHistory: '记录',
      tabSettings: '设置',
      loading: '加载中…',
      loadFailed: '读取数据失败',
      backToChat: '返回对话',
      dueNow: '现在该默写',
      upcoming: '接下来 7 天',
      dueEmpty: '现在没有到期的文章。',
      statDue: '待复习',
      statToday: '今日已默写',
      statStreak: '连续打卡',
      statAvg: '平均拟合度',
      start: '开始默写',
      cancel: '放弃',
      skip: '我已熟记',
      skipAsk: '标记为熟记？会跳过一次检查，直接进到下一档。',
      skipConfirmBtn: '确认熟记',
      skipped: '熟记',
      skippedNote: '已标记熟记',
      deleteAsk: '删除这篇文章？历史记录会保留。',
      deleteConfirm: '确认删除',
      submit: '提交检查',
      practiceHint: '凭记忆默写全文，标点和空格不计入差异。',
      needText: '先写点内容再提交',
      written: '已写',
      chars: '字',
      original: '原文',
      yourText: '你的默写',
      elapsed: '用时',
      metricChar: '字符拟合',
      metricWord: '用词贴合',
      metricSentence: '句子召回',
      metricClause: '分句覆盖',
      nextReview: '下次复习',
      missed: '没写出来的分句',
      diff: '逐字对照',
      diffHint: '红色为漏掉或写错，绿色为你多写的部分。',
      again: '再默写一次',
      done: '返回今日',
      addArticle: '新增文章',
      editArticle: '编辑文章',
      fTitle: '标题',
      fContent: '正文',
      fTags: '标签（可选，逗号分隔）',
      save: '保存',
      saveEdit: '保存修改',
      delete: '删除',
      edit: '编辑',
      recall: '默写',
      search: '搜索标题、正文或标签…',
      confirmDelete: '删除这篇文章？历史记录会保留。',
      stage: '档位',
      last: '上次',
      never: '未默写',
      historyEmpty: '还没有默写记录。',
      time: '时间',
      articleName: '文章',
      score: '拟合度',
      duration: '用时',
      rung: '档位变化',
      intervals: '复习间隔（天）',
      intervalsHint: '用逗号分隔，例如 1, 3, 7, 21',
      dailyGoal: '每日目标',
      strict: '标点与空格也算差异',
      badgeSetting: '侧栏数字提醒',
      badgeHint: '有到期的文章时，在侧栏 Recite 图标上显示数量；关掉后不再显示。',
      badgeToggle: '显示到期数量',
      settingsHint: '≥90% 升一档，70–89% 留档，50–69% 降档减半，<50% 回第 1 档 6 小时后重来。',
      statePath: '数据文件',
      saved: '已保存',
      saveSettings: '保存设置',
      add: '添加',
      cancelAdd: '取消',
      overdue: '逾期',
      tomorrow: '明天'
    };

    const EN = {
      title: 'Recite',
      subtitle: 'Spaced recall · dictation · fit score',
      nav: 'Recite',
      tabToday: 'Today',
      tabLibrary: 'Library',
      tabHistory: 'History',
      tabSettings: 'Settings',
      loading: 'Loading…',
      loadFailed: 'Could not load data',
      backToChat: 'Back to chat',
      dueNow: 'Due now',
      upcoming: 'Next 7 days',
      dueEmpty: 'Nothing is due.',
      statDue: 'Due',
      statToday: 'Done today',
      statStreak: 'Streak',
      statAvg: 'Avg fit',
      start: 'Recall',
      cancel: 'Discard',
      skip: 'I know it',
      skipAsk: 'Mark as memorised? This skips the check and moves up a rung.',
      skipConfirmBtn: 'Mark memorised',
      skipped: 'Known',
      skippedNote: 'Marked as memorised',
      deleteAsk: 'Delete this text? History is kept.',
      deleteConfirm: 'Delete',
      submit: 'Check',
      practiceHint: 'Write the text from memory; punctuation and spacing are ignored.',
      needText: 'Write something first',
      written: 'Written',
      chars: 'chars',
      original: 'Original',
      yourText: 'Your recall',
      elapsed: 'Elapsed',
      metricChar: 'Character fit',
      metricWord: 'Word fit',
      metricSentence: 'Sentence recall',
      metricClause: 'Clause coverage',
      nextReview: 'Next review',
      missed: 'Missed clauses',
      diff: 'Diff',
      diffHint: 'Red: missed or wrong. Green: added by you.',
      again: 'Recall again',
      done: 'Back to today',
      addArticle: 'New text',
      editArticle: 'Edit text',
      fTitle: 'Title',
      fContent: 'Text',
      fTags: 'Tags (optional, comma separated)',
      save: 'Save',
      saveEdit: 'Save changes',
      delete: 'Delete',
      edit: 'Edit',
      recall: 'Recall',
      search: 'Search title, text or tags…',
      confirmDelete: 'Delete this text? History is kept.',
      stage: 'Rung',
      last: 'Last',
      never: 'Never',
      historyEmpty: 'No recall attempts yet.',
      time: 'Time',
      articleName: 'Text',
      score: 'Fit',
      duration: 'Duration',
      rung: 'Rung change',
      intervals: 'Review intervals (days)',
      intervalsHint: 'Comma separated, e.g. 1, 3, 7, 21',
      dailyGoal: 'Daily goal',
      strict: 'Punctuation and spacing count',
      badgeSetting: 'Sidebar count badge',
      badgeHint: 'Shows how many texts are due on the Recite icon; turn it off to hide the number.',
      badgeToggle: 'Show the due count',
      settingsHint: '≥90% up a rung, 70–89% stays, 50–69% steps back, <50% restarts in 6 hours.',
      statePath: 'State file',
      saved: 'Saved',
      saveSettings: 'Save settings',
      add: 'Add',
      cancelAdd: 'Cancel',
      overdue: 'Overdue',
      tomorrow: 'Tomorrow'
    };

    let localeRef = null;
    let navDue = 0;
    let navBadgeOn = true;
    let navRefresh = null;
    function tr(key) {
      const id = localeRef && localeRef.getLocale ? (localeRef.getLocale().id || 'zh') : 'zh';
      const dict = String(id).toLowerCase().startsWith('en') ? EN : ZH;
      return dict[key] != null ? dict[key] : (ZH[key] != null ? ZH[key] : key);
    }

    /* ------------------------------------------------------------------ *
     * Styles — host tokens, page layout
     * ------------------------------------------------------------------ */
    const CSS = `
.rc-page{height:100%;overflow:auto;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#111);font-size:13px;line-height:1.55;}
.rc-wrap{max-width:880px;margin:0 auto;padding:28px 32px 48px;}
.rc-page-head{display:flex;align-items:flex-start;gap:12px;margin-bottom:20px;}
.rc-page-head h1{margin:0;font-size:18px;font-weight:600;line-height:1.3;}
.rc-page-head p{margin:2px 0 0;font-size:12px;color:var(--dsw-alias-label-secondary,#888);}
.rc-grow{flex:1;}
.rc-tabs{display:flex;gap:20px;border-bottom:1px solid var(--dsw-alias-border-l1,#e8e8e8);margin-bottom:18px;}
.rc-tab{position:relative;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#888);padding:0 0 10px;font:inherit;font-size:13px;cursor:pointer;}
.rc-tab:hover{color:var(--dsw-alias-label-primary,#111);}
.rc-tab.on{color:var(--dsw-alias-label-primary,#111);font-weight:500;}
.rc-tab.on::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--dsw-alias-brand-primary,#4a6bff);border-radius:2px;}
.rc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px;}
.rc-tile{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-tile b{display:block;font-size:20px;font-weight:600;line-height:1.2;}
.rc-tile span{font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);}
.rc-tile.ok{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2ea043) 45%,var(--dsw-alias-border-l1,#e8e8e8));}
.rc-h{display:flex;align-items:baseline;gap:8px;margin:20px 0 8px;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary,#777);}
.rc-h:first-child{margin-top:0;}
.rc-h .n{font-weight:400;color:var(--dsw-alias-label-secondary,#999);}
.rc-h .ln{flex:1;height:1px;background:var(--dsw-alias-border-l1,#eee);margin-left:4px;}
.rc-item{display:flex;align-items:center;gap:12px;padding:11px 12px;border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;margin-bottom:8px;background:var(--dsw-alias-bg-layer-1,#fff);}
.rc-item.over{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 40%,var(--dsw-alias-border-l1,#e8e8e8));}
.rc-item .main{flex:1;min-width:0;}
.rc-item .main b{display:block;font-size:13.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rc-item .main span{display:block;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-top:1px;}
.rc-pill{font-size:11px;line-height:1;padding:4px 8px;border-radius:6px;background:var(--dsw-alias-bg-layer-2,#f3f3f3);color:var(--dsw-alias-label-secondary,#777);white-space:nowrap;}
.rc-pill.bad{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 12%,transparent);color:var(--dsw-alias-state-error-primary,#e5484d);}
.rc-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dsw-alias-border-l1,#e0e0e0);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#111);border-radius:8px;padding:6px 12px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap;}
.rc-btn:hover{background:var(--dsw-alias-bg-layer-2,#f7f7f7);}
.rc-btn.primary{background:var(--dsw-alias-brand-primary,#4a6bff);border-color:transparent;color:#fff;}
.rc-btn.primary:hover{filter:brightness(1.06);}
.rc-btn.ghost{border-color:transparent;background:transparent;}
.rc-btn.ghost:hover{background:var(--dsw-alias-bg-layer-2,#f3f3f3);}
.rc-btn.danger{border-color:transparent;background:transparent;color:var(--dsw-alias-state-error-primary,#e5484d);}
.rc-btn.danger:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 9%,transparent);}
.rc-btn:disabled{opacity:.45;cursor:not-allowed;}
.rc-iconbtn{width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#888);cursor:pointer;font-size:15px;line-height:1;}
.rc-iconbtn:hover{background:var(--dsw-alias-bg-layer-2,#f3f3f3);color:var(--dsw-alias-label-primary,#111);}
.rc-empty{border:1px dashed var(--dsw-alias-border-l2,#ddd);border-radius:10px;padding:44px 16px;text-align:center;color:var(--dsw-alias-label-secondary,#888);font-size:12.5px;}
.rc-input,.rc-textarea{width:100%;box-sizing:border-box;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,#e0e0e0);border-radius:8px;color:var(--dsw-alias-label-primary,#111);padding:8px 10px;font:inherit;font-size:13px;outline:none;}
.rc-input:focus,.rc-textarea:focus{border-color:var(--dsw-alias-brand-primary,#4a6bff);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary,#4a6bff) 16%,transparent);}
.rc-textarea{resize:vertical;line-height:1.8;}
.rc-form{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:14px;margin-bottom:14px;background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-field{margin-bottom:10px;}
.rc-field label{display:block;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-bottom:4px;}
.rc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
.rc-muted{color:var(--dsw-alias-label-secondary,#888);font-size:11.5px;}
.rc-practice-head{display:flex;align-items:center;gap:10px;margin-bottom:10px;}
.rc-practice-head b{font-size:14px;font-weight:600;}
.rc-timer{margin-left:auto;font-variant-numeric:tabular-nums;font-size:12px;color:var(--dsw-alias-label-secondary,#888);border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:6px;padding:2px 8px;}
.rc-write{min-height:340px;}
.rc-foot{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);}
.rc-score{display:flex;align-items:center;gap:18px;padding:14px 16px;border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;margin-bottom:14px;}
.rc-score .num{font-size:38px;font-weight:650;line-height:1;font-variant-numeric:tabular-nums;}
.rc-score .num i{font-style:normal;font-size:14px;font-weight:400;color:var(--dsw-alias-label-secondary,#888);margin-left:2px;}
.rc-score .meta{flex:1;min-width:0;}
.rc-score .meta b{font-size:14px;font-weight:600;}
.rc-score .meta span{display:block;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);}
.rc-metrics{display:grid;grid-template-columns:1fr 1fr;gap:10px 20px;margin-bottom:14px;}
.rc-metric .top{display:flex;justify-content:space-between;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-bottom:3px;}
.rc-metric .top b{color:var(--dsw-alias-label-primary,#111);font-weight:500;font-variant-numeric:tabular-nums;}
.rc-track{height:6px;border-radius:99px;background:var(--dsw-alias-bg-layer-2,#eee);overflow:hidden;}
.rc-track i{display:block;height:100%;border-radius:99px;background:var(--dsw-alias-brand-primary,#4a6bff);}
.rc-track i.ok{background:var(--dsw-alias-state-success-primary,#2ea043);}
.rc-track i.low{background:var(--dsw-alias-state-error-primary,#e5484d);}
.rc-note{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:12.5px;background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-miss{border-radius:8px;padding:8px 10px;margin-bottom:6px;font-size:12.5px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 8%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 20%,transparent);display:flex;gap:10px;}
.rc-miss .sim{margin-left:auto;color:var(--dsw-alias-label-secondary,#888);font-size:11.5px;white-space:nowrap;}
.rc-diff{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.rc-pane{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-1,#fff);}
.rc-pane .ph{padding:6px 10px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);border-bottom:1px solid var(--dsw-alias-border-l1,#eee);background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-pane .bx{padding:10px;max-height:240px;overflow:auto;white-space:pre-wrap;line-height:1.85;font-size:12.5px;}
.rc-del{color:var(--dsw-alias-state-error-primary,#e5484d);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 14%,transparent);border-radius:3px;text-decoration:line-through;}
.rc-ins{color:var(--dsw-alias-state-success-primary,#2ea043);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2ea043) 14%,transparent);border-radius:3px;}
.rc-table{width:100%;border-collapse:collapse;font-size:12.5px;}
.rc-table th{text-align:left;font-weight:500;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1,#e8e8e8);}
.rc-table td{padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1,#f0f0f0);}
.rc-setting{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:12px 14px;margin-bottom:10px;}
.rc-setting b{display:block;font-size:13px;font-weight:600;margin-bottom:2px;}
.rc-setting .h{font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-bottom:8px;}
.rc-check{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;}
.rc-err{margin-bottom:12px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 26%,transparent);color:var(--dsw-alias-state-error-primary,#b42318);font-size:12.5px;}
.rc-ok{margin-bottom:12px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2ea043) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary,#2ea043) 26%,transparent);color:var(--dsw-alias-state-success-primary,#1a7f37);font-size:12.5px;}
.rc-navicon{position:relative;display:inline-flex;align-items:center;justify-content:center;color:currentColor;}
.rc-count{position:absolute;top:-6px;right:-6px;min-width:14px;height:14px;padding:0 3px;border-radius:7px;background:var(--dsw-alias-state-error-primary,#e5484d);color:#fff;font-size:9.5px;font-weight:600;line-height:1;display:inline-flex;align-items:center;justify-content:center;font-variant-numeric:tabular-nums;box-shadow:0 0 0 1.5px var(--dsw-alias-bg-layer-1,#fff);}
.rc-dot{position:absolute;right:0;bottom:0;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-error-primary,#e5484d);}
@media (max-width:760px){.rc-page .rc-wrap{padding:20px 16px 40px}.rc-grid{grid-template-columns:1fr 1fr}.rc-diff{grid-template-columns:1fr}.rc-metrics{grid-template-columns:1fr}}
`;

    function StyleTag() {
      return h('style', { dangerouslySetInnerHTML: { __html: CSS } });
    }

    /* ------------------------------------------------------------------ *
     * Helpers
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

    function fmtDate(iso) {
      const d = new Date(iso);
      const p = (n) => String(n).padStart(2, '0');
      return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }

    function dueText(iso) {
      const diff = new Date(iso).getTime() - Date.now();
      if (diff <= 0) {
        const over = -diff;
        const d = Math.floor(over / 86400000);
        if (d >= 1) return tr('overdue') + ' ' + d + 'd';
        return tr('overdue') + ' ' + Math.max(1, Math.floor(over / 3600000)) + 'h';
      }
      if (diff < 86400000) return Math.max(1, Math.round(diff / 3600000)) + 'h';
      const d = Math.round(diff / 86400000);
      return d === 1 ? tr('tomorrow') : d + 'd';
    }

    function scoreColor(score) {
      if (score >= 90) return 'var(--dsw-alias-state-success-primary,#2ea043)';
      if (score >= 70) return 'var(--dsw-alias-state-warn-primary,#b26b00)';
      return 'var(--dsw-alias-state-error-primary,#e5484d)';
    }

    function gradeText(score) {
      if (score >= 99) return '过目成诵';
      if (score >= 95) return '非常扎实';
      if (score >= 85) return '基本掌握';
      if (score >= 70) return '及格线';
      if (score >= 55) return '记忆模糊';
      return '几乎没记住';
    }

    /* ------------------------------------------------------------------ *
     * Sidebar icon (sidebar.panellist)
     * ------------------------------------------------------------------ */
    function NavIcon(props) {
      const size = props && props.size ? props.size : 16;
      return h(React.Fragment, null,
        h(StyleTag),
        h('span', { className: 'rc-navicon', style: { width: size, height: size }, 'aria-hidden': true },
          h('svg', {
            width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
            stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round'
          },
          h('path', { d: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20' }),
            h('path', { d: 'M6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3z' }),
            h('path', { d: 'M9 8l2.5 2.5L16 6' })),
          navDue > 0 ? h('span', { className: 'rc-dot' }) : null));
    }

    /* ------------------------------------------------------------------ *
     * Page
     * ------------------------------------------------------------------ */
    function Page() {
      const [tab, setTab] = useState('today');
      const [data, setData] = useState(null);
      const [err, setErr] = useState('');
      const [notice, setNotice] = useState('');
      const [practice, setPractice] = useState(null);
      const [report, setReport] = useState(null);
      const [confirmSkip, setConfirmSkip] = useState(false);
      const [text, setText] = useState('');
      const [startedAt, setStartedAt] = useState(0);
      const [now, setNow] = useState(Date.now());
      const areaRef = useRef(null);

      const load = useCallback(async () => {
        try {
          const d = await api('state');
          setData(d);
          setErr('');
          if (navRefresh) navRefresh(d);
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
          setPractice({ id: d.article.id, title: d.article.title, meta: d.article, content: d.content });
          setText('');
          setConfirmSkip(false);
          setNotice('');
          setStartedAt(Date.now());
          setNow(Date.now());
          setTimeout(() => areaRef.current && areaRef.current.focus(), 40);
        } catch (e) {
          setErr(String(e.message || e));
        }
      };

      const submit = async () => {
        if (!text.trim()) { setErr(tr('needText')); return; }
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

      const skip = async () => {
        try {
          const r = await api('skip', {
            id: practice.id,
            durationSec: Math.round((Date.now() - startedAt) / 1000)
          });
          setPractice(null);
          setText('');
          setConfirmSkip(false);
          setErr('');
          setNotice(tr('skippedNote') + ' · ' + tr('nextReview') + ' ' + dueText(r.schedule.dueAt));
          load();
        } catch (e) {
          setErr(String(e.message || e));
        }
      };

      let body;
      if (practice) {
        const core = Array.from(String(practice.content || '').replace(/\s+/g, ''));
        const placeholder = core.length > 12 ? core.slice(0, 12).join('') + '…' : tr('yourText') + '…';
        body = h('div', null,
          h('div', { className: 'rc-practice-head' },
            h('button', { className: 'rc-iconbtn', title: tr('done'), onClick: () => { setPractice(null); setText(''); setErr(''); } }, '←'),
            h('b', null, practice.title),
            h('span', { className: 'rc-timer' }, tr('elapsed') + ' ' + fmtClock((now - startedAt) / 1000))),
          h('div', { className: 'rc-muted', style: { marginBottom: '8px' } }, tr('practiceHint')),
          h('textarea', {
            className: 'rc-textarea rc-write',
            ref: areaRef,
            value: text,
            placeholder,
            onChange: (e) => setText(e.target.value)
          }),
          h('div', { className: 'rc-foot' },
            h('span', null, tr('written') + ' ' + Array.from(text.replace(/\s+/g, '')).length + ' ' + tr('chars')),
            h('span', { className: 'rc-grow' }),
            confirmSkip
              ? h(React.Fragment, null,
                h('span', { className: 'rc-muted' }, tr('skipAsk')),
                h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmSkip(false) }, tr('cancel')),
                h('button', { className: 'rc-btn primary', type: 'button', onClick: skip }, tr('skipConfirmBtn')))
              : h(React.Fragment, null,
                h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => { setPractice(null); setText(''); setConfirmSkip(false); } }, tr('cancel')),
                h('button', { className: 'rc-btn', type: 'button', onClick: () => setConfirmSkip(true) }, tr('skip')),
                h('button', { className: 'rc-btn primary', type: 'button', onClick: submit, disabled: !text.trim() }, tr('submit')))));
      } else if (report) {
        const miss = report.missingClauses || [];
        body = h('div', null,
          h('div', { className: 'rc-score' },
            h('div', { className: 'num', style: { color: scoreColor(report.score) } }, String(report.score), h('i', null, '%')),
            h('div', { className: 'meta' },
              h('b', { style: { color: scoreColor(report.score) } }, gradeText(report.score)),
              h('span', null, (report.article ? report.article.title : '') + ' · ' + report.counts.origLen + ' / ' + report.counts.typedLen + ' ' + tr('chars') + ' · ' + fmtClock(report.elapsedSec))),
            h('button', { className: 'rc-btn', type: 'button', onClick: () => setReport(null) }, tr('done'))),
          h('div', { className: 'rc-metrics' },
            metric(tr('metricChar'), report.metrics.charF1),
            metric(tr('metricWord'), report.metrics.wordF1),
            metric(tr('metricSentence'), report.metrics.sentRecall),
            metric(tr('metricClause'), report.metrics.clauseRecall)),
          h('div', { className: 'rc-note' },
            h('b', null, tr('nextReview') + '：'),
            dueText(report.schedule.dueAt) + '（' + nextActionText(report.schedule) + '）'),
          miss.length
            ? h('div', null,
              h('div', { className: 'rc-h' }, h('span', null, tr('missed')), h('span', { className: 'n' }, miss.length), h('span', { className: 'ln' })),
              miss.map((c, i) => h('div', { className: 'rc-miss', key: i },
                h('span', null, c.text),
                h('span', { className: 'sim' }, Math.round(c.sim * 100) + '%'))))
            : null,
          report.ops
            ? h('div', null,
              h('div', { className: 'rc-h' }, h('span', null, tr('diff')), h('span', { className: 'ln' })),
              h('div', { className: 'rc-diff' },
                pane(tr('original'), diffNodes(report.ops, 'orig')),
                pane(tr('yourText'), diffNodes(report.ops, 'typed'))),
              h('div', { className: 'rc-muted', style: { marginTop: '6px' } }, tr('diffHint')))
            : null,
          h('div', { className: 'rc-foot', style: { marginTop: '14px' } },
            h('span', { className: 'rc-grow' }),
            h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setReport(null) }, tr('done')),
            h('button', { className: 'rc-btn primary', type: 'button', onClick: () => startRecall(report.article.id) }, tr('again'))));
      } else if (tab === 'today') {
        body = !data
          ? h('div', { className: 'rc-muted' }, err ? tr('loadFailed') + '：' + err : tr('loading'))
          : renderToday(data, startRecall);
      } else if (tab === 'library') {
        body = h(Library, { data, onChanged: load, onStart: startRecall });
      } else if (tab === 'history') {
        body = h(History, null);
      } else {
        body = h(Settings, { data, refresh: load });
      }

      const busy = practice || report;
      const tabs = [['today', tr('tabToday')], ['library', tr('tabLibrary')], ['history', tr('tabHistory')], ['settings', tr('tabSettings')]];

      return h(React.Fragment, null,
        h(StyleTag),
        h('div', { className: 'rc-page' },
          h('div', { className: 'rc-wrap' },
            h('div', { className: 'rc-page-head' },
              h('div', null,
                h('h1', null, tr('title')),
                h('p', null, tr('subtitle'))),
              h('span', { className: 'rc-grow' }),
              h('button', {
                className: 'rc-btn ghost', type: 'button',
                onClick: () => { const layout = ctxLayout && ctxLayout.selectPanel; if (layout) ctxLayout.selectPanel('conversation'); }
              }, '← ' + tr('backToChat'))),
            h('div', { className: 'rc-tabs' },
              tabs.map(([id, label]) => h('button', {
                key: id,
                type: 'button',
                className: 'rc-tab' + (tab === id && !busy ? ' on' : ''),
                onClick: () => { setTab(id); setPractice(null); setReport(null); setErr(''); setNotice(''); }
              }, label))),
            err ? h('div', { className: 'rc-err' }, err) : null,
            notice ? h('div', { className: 'rc-ok' }, notice) : null,
            body)));
    }

    let ctxLayout = null;

    function metric(label, value) {
      const pct = Math.max(0, Math.min(100, Math.round((value || 0) * 100)));
      const cls = pct >= 80 ? 'ok' : (pct < 50 ? 'low' : '');
      return h('div', { className: 'rc-metric' },
        h('div', { className: 'top' }, h('span', null, label), h('b', null, pct + '%')),
        h('div', { className: 'rc-track' }, h('i', { className: cls, style: { width: pct + '%' } })));
    }

    function pane(title, nodes) {
      return h('div', { className: 'rc-pane' },
        h('div', { className: 'ph' }, title),
        h('div', { className: 'bx' }, nodes));
    }

    function diffNodes(ops, side) {
      return ops.map((op, i) => {
        if (op.t === 'eq') return h('span', { key: i }, op.text);
        if (side === 'orig' && op.t === 'del') return h('span', { key: i, className: 'rc-del' }, op.text);
        if (side === 'typed' && op.t === 'ins') return h('span', { key: i, className: 'rc-ins' }, op.text);
        return null;
      });
    }

    function nextActionText(schedule) {
      if (schedule.action === 'up') return '升到第 ' + (schedule.stage + 1) + ' 档';
      if (schedule.action === 'stay') return '留在第 ' + (schedule.stage + 1) + ' 档';
      if (schedule.action === 'shrink') return '退到第 ' + (schedule.stage + 1) + ' 档';
      return '回到第 1 档，6 小时后再来';
    }

    function renderToday(data, startRecall) {
      const due = data.due || [];
      const upcoming = (data.articles || []).filter((a) => new Date(a.dueAt).getTime() > Date.now());
      const stats = data.stats || {};
      const goal = (data.settings && data.settings.dailyGoal) || 0;
      const todayDone = stats.today || 0;
      return h('div', null,
        h('div', { className: 'rc-grid' },
          tile(stats.due != null ? stats.due : due.length, tr('statDue')),
          tile(goal > 0 ? todayDone + ' / ' + goal : String(todayDone), tr('statToday'), goal > 0 && todayDone >= goal),
          tile(stats.streak || 0, tr('statStreak')),
          tile(stats.avg == null ? '—' : stats.avg + '%', tr('statAvg'))),
        h('div', { className: 'rc-h' }, h('span', null, tr('dueNow')), h('span', { className: 'n' }, due.length), h('span', { className: 'ln' })),
        due.length
          ? due.slice(0, 50).map((a) => h('div', { className: 'rc-item over', key: a.id },
            h('div', { className: 'main' },
              h('b', null, a.title),
              h('span', null, tr('stage') + ' ' + (a.stage + 1) + ' · ' + a.chars + ' ' + tr('chars') + ' · ' + tr('last') + ' ' + (a.lastScore == null ? tr('never') : a.lastScore + '%'))),
            h('span', { className: 'rc-pill bad' }, dueText(a.dueAt)),
            h('button', { className: 'rc-btn primary', type: 'button', onClick: () => startRecall(a.id) }, tr('start'))))
           : h('div', { className: 'rc-empty' }, tr('dueEmpty')),
        due.length > 50
          ? h('div', { className: 'rc-muted', style: { marginTop: '6px' } }, '还有 ' + (due.length - 50) + ' 篇到期')
          : null,
        upcoming.length
          ? h('div', null,
            h('div', { className: 'rc-h', style: { marginTop: '24px' } }, h('span', null, tr('upcoming')), h('span', { className: 'ln' })),
            upcoming.slice(0, 30).map((a) => h('div', { className: 'rc-item', key: a.id },
              h('div', { className: 'main' },
                h('b', null, a.title),
                h('span', null, tr('stage') + ' ' + (a.stage + 1) + ' · ' + a.chars + ' ' + tr('chars'))),
              h('span', { className: 'rc-pill' }, dueText(a.dueAt)),
              h('button', { className: 'rc-btn', type: 'button', onClick: () => startRecall(a.id) }, tr('recall')))),
            upcoming.length > 30
              ? h('div', { className: 'rc-muted', style: { marginTop: '6px' } }, '还有 ' + (upcoming.length - 30) + ' 篇')
              : null)
          : null);
    }

    function tile(value, label, ok) {
      return h('div', { className: 'rc-tile' + (ok ? ' ok' : '') }, h('b', null, String(value)), h('span', null, label));
    }

    /* ------------------------------------------------------------------ *
     * Library
     * ------------------------------------------------------------------ */
    function Library(props) {
      const [q, setQ] = useState('');
      const [form, setForm] = useState(null);
      const [err, setErr] = useState('');
      const [confirmId, setConfirmId] = useState(null);
      const articles = (props.data && props.data.articles) || [];
      const filtered = q.trim()
        ? articles.filter((a) => (a.title + ' ' + a.preview + ' ' + (a.tags || []).join(' ')).toLowerCase().includes(q.trim().toLowerCase()))
        : articles;

      const beginAdd = () => setForm({ title: '', content: '', tags: '' });
      const beginEdit = async (a) => {
        try {
          const d = await api('article?id=' + encodeURIComponent(a.id));
          setForm({ id: a.id, title: a.title, content: d.content, tags: (a.tags || []).join(', ') });
        } catch (e) { setErr(String(e.message || e)); }
      };

      const save = async () => {
        if (!form || !form.title.trim() || !form.content.trim()) return;
        setForm({ ...form, busy: true });
        try {
          if (form.id) {
            await api('update', { id: form.id, title: form.title, content: form.content, tags: form.tags });
          } else {
            await api('add', { title: form.title, content: form.content, tags: form.tags.split(/[,，]/).map((s) => s.trim()).filter(Boolean) });
          }
          setForm(null);
          setErr('');
          props.onChanged();
        } catch (e) {
          setErr(String(e.message || e));
          setForm({ ...form, busy: false });
        }
      };

      const remove = async (a) => {
        try { await api('remove', { id: a.id }); setConfirmId(null); props.onChanged(); } catch (e) { setErr(String(e.message || e)); }
      };

      return h('div', null,
        err ? h('div', { className: 'rc-err' }, err) : null,
        h('div', { className: 'rc-row', style: { marginBottom: '12px' } },
          h('input', { className: 'rc-input', style: { flex: 1, minWidth: '200px' }, placeholder: tr('search'), value: q, onChange: (e) => setQ(e.target.value) }),
          h('button', { className: 'rc-btn primary', type: 'button', onClick: beginAdd }, '＋ ' + tr('addArticle'))),
        form
          ? h('div', { className: 'rc-form' },
            h('div', { className: 'rc-field' },
              h('label', null, tr('fTitle')),
              h('input', { className: 'rc-input', value: form.title, onChange: (e) => setForm({ ...form, title: e.target.value }) })),
            h('div', { className: 'rc-field' },
              h('label', null, tr('fContent')),
              h('textarea', { className: 'rc-textarea', style: { minHeight: '160px' }, value: form.content, onChange: (e) => setForm({ ...form, content: e.target.value }) })),
            h('div', { className: 'rc-field' },
              h('label', null, tr('fTags')),
              h('input', { className: 'rc-input', value: form.tags, onChange: (e) => setForm({ ...form, tags: e.target.value }) })),
            h('div', { className: 'rc-row' },
              h('button', { className: 'rc-btn primary', type: 'button', onClick: save, disabled: form.busy || !form.title.trim() || !form.content.trim() }, form.id ? tr('saveEdit') : tr('add')),
              h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setForm(null) }, tr('cancelAdd'))))
          : null,
        filtered.length
          ? filtered.slice(0, 200).map((a) => h('div', { className: 'rc-item', key: a.id },
            h('div', { className: 'main' },
              h('b', null, a.title),
              h('span', null, tr('stage') + ' ' + (a.stage + 1) + ' · ' + a.chars + ' ' + tr('chars') + ' · ' + tr('last') + ' ' + (a.lastScore == null ? tr('never') : a.lastScore + '%'))),
            h('span', { className: 'rc-pill' + (new Date(a.dueAt).getTime() <= Date.now() ? ' bad' : '') }, dueText(a.dueAt)),
            h('button', { className: 'rc-btn', type: 'button', onClick: () => props.onStart(a.id) }, tr('recall')),
            h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => beginEdit(a) }, tr('edit')),
            confirmId === a.id
              ? h(React.Fragment, null,
                h('span', { className: 'rc-muted' }, tr('deleteAsk')),
                h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmId(null) }, tr('cancel')),
                h('button', { className: 'rc-btn danger', type: 'button', onClick: () => remove(a) }, tr('deleteConfirm')))
              : h('button', { className: 'rc-btn danger', type: 'button', onClick: () => setConfirmId(a.id) }, tr('delete'))))
          : h('div', { className: 'rc-empty' },
            h('div', null, '文章库还是空的。'),
            h('div', { style: { marginTop: '12px' } }, h('button', { className: 'rc-btn primary', type: 'button', onClick: beginAdd }, '添加第一篇'))),
        filtered.length > 200
          ? h('div', { className: 'rc-muted', style: { marginTop: '8px' } }, '共 ' + filtered.length + ' 篇，先显示前 200 篇，用搜索缩小范围。')
          : null);
    }

    /* ------------------------------------------------------------------ *
     * History
     * ------------------------------------------------------------------ */
    function History() {
      const [rows, setRows] = useState(null);
      useEffect(() => { api('history?limit=60').then((d) => setRows(d.sessions || [])).catch(() => setRows([])); }, []);
      if (!rows) return h('div', { className: 'rc-muted' }, tr('loading'));
      if (!rows.length) return h('div', { className: 'rc-empty' }, tr('historyEmpty'));
      return h('table', { className: 'rc-table' },
        h('thead', null, h('tr', null,
          h('th', null, tr('time')), h('th', null, tr('articleName')), h('th', null, tr('score')),
          h('th', null, tr('duration')), h('th', null, tr('rung')))),
        h('tbody', null, rows.map((s) => h('tr', { key: s.id },
          h('td', { className: 'rc-muted' }, fmtDate(s.at)),
          h('td', null, s.title),
          s.skipped
            ? h('td', null, h('span', { className: 'rc-pill' }, tr('skipped')))
            : h('td', { style: { color: scoreColor(s.score), fontWeight: 500 } }, s.score + '%'),
          h('td', { className: 'rc-muted' }, fmtClock(s.elapsedSec)),
          h('td', { className: 'rc-muted' }, (s.stageBefore + 1) + ' → ' + (s.stageAfter + 1))))));
    }

    /* ------------------------------------------------------------------ *
     * Settings
     * ------------------------------------------------------------------ */
    function Settings(props) {
      const st = (props.data && props.data.settings) || { intervals: [1], dailyGoal: 2, strictPunct: false };
      const [intervals, setIntervals] = useState((st.intervals || []).join(', '));
      const [goal, setGoal] = useState(String(st.dailyGoal == null ? 2 : st.dailyGoal));
      const [strict, setStrict] = useState(!!st.strictPunct);
      const [badge, setBadge] = useState(st.showBadge !== false);
      const [saved, setSaved] = useState(false);

      const save = async () => {
        try {
          await api('settings', { intervals, dailyGoal: goal, strictPunct: strict, showBadge: badge });
          setSaved(true);
          setTimeout(() => setSaved(false), 1500);
          props.refresh();
        } catch (e) {
          window.alert(String(e.message || e));
        }
      };

      return h('div', { style: { maxWidth: '560px' } },
        h('div', { className: 'rc-setting' },
          h('b', null, tr('intervals')),
          h('div', { className: 'h' }, tr('intervalsHint')),
          h('input', { className: 'rc-input', value: intervals, onChange: (e) => setIntervals(e.target.value) })),
        h('div', { className: 'rc-setting' },
          h('b', null, tr('dailyGoal')),
          h('div', { className: 'h' }, tr('settingsHint')),
          h('input', { className: 'rc-input', style: { maxWidth: '120px' }, value: goal, onChange: (e) => setGoal(e.target.value) })),
        h('div', { className: 'rc-setting' },
          h('b', null, tr('strict')),
          h('div', { className: 'h' }, tr('settingsHint')),
          h('label', { className: 'rc-check' },
            h('input', { type: 'checkbox', checked: strict, onChange: (e) => setStrict(e.target.checked) }),
            h('span', null, tr('strict')))),
        h('div', { className: 'rc-setting' },
          h('b', null, tr('badgeSetting')),
          h('div', { className: 'h' }, tr('badgeHint')),
          h('label', { className: 'rc-check' },
            h('input', { type: 'checkbox', checked: badge, onChange: (e) => setBadge(e.target.checked) }),
            h('span', null, tr('badgeToggle')))),
        h('div', { className: 'rc-row' },
          h('button', { className: 'rc-btn primary', type: 'button', onClick: save }, tr('saveSettings')),
          saved ? h('span', { className: 'rc-muted' }, tr('saved')) : null),
        h('div', { className: 'rc-muted', style: { marginTop: '16px', wordBreak: 'break-all' } },
          tr('statePath') + '：' + ((props.data && props.data.statePath) || '—')));
    }

    /* ------------------------------------------------------------------ *
     * Client plugin
     * ------------------------------------------------------------------ */
    return {
      inject: ['slots'],
      apply(ctx) {
        const styles = stylesBuiltin || ctx.get('styles');
        if (styles && styles.insert) {
          try { ctx.effect(() => styles.insert(CSS), 'recite:styles'); } catch { /* style tags render with the components */ }
        }

        localeRef = ctx.get('locale') || null;
        ctxLayout = ctx.get('layout') || null;
        try {
          if (localeRef && localeRef.register) {
            localeRef.register('recite', 'zh', ZH);
            localeRef.register('recite', 'en', EN);
          }
        } catch { /* local dictionary remains */ }

        // The sidebar resolves its row label from this registration, so the due
        // count rides in the label ("Recite · 3") and updates by re-registering.
        const navLabel = () => (navBadgeOn && navDue > 0 ? tr('nav') + ' · ' + navDue : tr('nav'));
        ctx.slots.inject('sidebar.panellist', () => {
          let last = navLabel();
          let dispose = ctx.slots.register({
            name: 'sidebar.panellist',
            id: 'recite',
            order: 15,
            label: last
          }, NavIcon);
          const poll = async (preloaded) => {
            try {
              const d = preloaded || await api('state');
              navDue = d.due ? d.due.length : 0;
              navBadgeOn = !d.settings || d.settings.showBadge !== false;
              const next = navLabel();
              if (next !== last) {
                last = next;
                dispose();
                dispose = ctx.slots.register({
                  name: 'sidebar.panellist',
                  id: 'recite',
                  order: 15,
                  label: next
                }, NavIcon);
              }
            } catch { /* keep the previous label */ }
          };
          navRefresh = poll;
          poll();
          const id = setInterval(poll, 60000);
          return () => { clearInterval(id); dispose(); if (navRefresh === poll) navRefresh = null; };
        });

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'recite'
        }, Page));
      }
    };
  }
});
