/**
 * Recite 0.3.0 — Client half.
 *
 * A first-class sidebar panel: the `sidebar.panellist` icon switches the
 * central column to the `main` panel keyed `recite`, exactly like Plugins or
 * Scheduled tasks. Native page layout, host theme tokens, no modal.
 */
import { renderMarkdownMath } from './client/math-markdown.js';
import { KATEX_CSS } from './client/katex-css.js';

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
      title: '默写',
      subtitle: '记忆曲线 · 拟合度 · 逐字对照',
      nav: '默写',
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
      statAvg: '平均拟合度',
      start: '开始默写',
      cancel: '放弃',
      skip: '我已熟记',
      skipAsk: '标记为熟记？会跳过一次检查，直接进到下一档。',
      skipConfirmBtn: '确认熟记',
      skipped: '熟记',
      skippedNote: '已标记熟记',
      deleteAsk: '把这篇文章移入回收站？历史记录会保留。',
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
      fTitle: '标题',
      fContent: '正文',
      fTags: '标签（可选，逗号分隔）',
      saveEdit: '保存修改',
      delete: '删除',
      edit: '编辑',
      recall: '默写',
      search: '搜索标题、正文或标签…',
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
      tomorrow: '明天',
      colon: '：',
      gradePerfect: '过目成诵',
      gradeStrong: '非常扎实',
      gradeGood: '基本掌握',
      gradePass: '及格线',
      gradeVague: '记忆模糊',
      gradeBlank: '几乎没记住',
      actionUp: '升到第 {n} 档',
      actionStay: '留在第 {n} 档',
      actionShrink: '退到第 {n} 档',
      actionReset: '回到第 1 档，6 小时后再来',
      moreDue: '还有 {n} 篇到期',
      moreUpcoming: '还有 {n} 篇',
      libEmpty: '文章库还是空的。',
      libAddFirst: '添加第一篇',
      libTrunc: '共 {n} 篇，先显示前 200 篇，用搜索缩小范围。',
      metaDesc: '在 DSH 里维护一个文章库，按记忆曲线提醒你默写：面板列出该默写的文章，你凭记忆写出来，它给出拟合度、漏掉的分句和下次复习时间。'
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
      statAvg: 'Avg fit',
      start: 'Recall',
      cancel: 'Discard',
      skip: 'I know it',
      skipAsk: 'Mark as memorised? This skips the check and moves up a rung.',
      skipConfirmBtn: 'Mark memorised',
      skipped: 'Known',
      skippedNote: 'Marked as memorised',
      deleteAsk: 'Move this text to the trash? History is kept.',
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
      fTitle: 'Title',
      fContent: 'Text',
      fTags: 'Tags (optional, comma separated)',
      saveEdit: 'Save changes',
      delete: 'Delete',
      edit: 'Edit',
      recall: 'Recall',
      search: 'Search title, text or tags…',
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
      tomorrow: 'Tomorrow',
      colon: ': ',
      gradePerfect: 'Word-perfect',
      gradeStrong: 'Very solid',
      gradeGood: 'Basically there',
      gradePass: 'Passable',
      gradeVague: 'Hazy',
      gradeBlank: 'Barely there',
      actionUp: 'Up to rung {n}',
      actionStay: 'Stays at rung {n}',
      actionShrink: 'Back to rung {n}',
      actionReset: 'Restart at rung 1 in 6 hours',
      moreDue: '{n} more due',
      moreUpcoming: '{n} more',
      libEmpty: 'The library is empty.',
      libAddFirst: 'Add the first text',
      libTrunc: 'Showing the first 200 of {n} — use search to narrow it.',
      metaDesc: 'Keep your own library of texts inside DeepSeek Harness and practise recall on an Ebbinghaus ladder: the page lists what is due, you type the text from memory, and Recite scores the fit, names the clauses you missed, and schedules the next review.'
    };

    const JA = {
      title: '暗唱',
      subtitle: '間隔反復 · 適合度 · 差分',
      nav: '暗唱',
      tabToday: '今日',
      tabLibrary: 'ライブラリ',
      tabHistory: '履歴',
      tabSettings: '設定',
      loading: '読み込み中…',
      loadFailed: 'データを読み込めませんでした',
      backToChat: 'チャットに戻る',
      dueNow: '今すぐ復習',
      upcoming: '今後7日間',
      dueEmpty: '復習する項目はありません。',
      statDue: '要復習',
      statToday: '今日の完了',
      statAvg: '平均適合度',
      start: '書き出し',
      cancel: '破棄',
      skip: '覚えた',
      skipAsk: '覚えたにしますか？確認を省略して1段階上がります。',
      skipConfirmBtn: '覚えた',
      skipped: '覚えた',
      skippedNote: '覚えたにしました',
      deleteAsk: 'この文章をゴミ箱へ移動しますか？履歴は保持されます。',
      deleteConfirm: '削除',
      submit: '確認',
      practiceHint: '文章を暗記して書き出してください。句読点と空白は無視されます。',
      needText: '先に何か書き出してください',
      written: '書き出し',
      chars: '文字',
      original: '原文',
      yourText: 'あなたの書き出し',
      elapsed: '経過時間',
      metricChar: '文字の適合度',
      metricWord: '単語の適合度',
      metricSentence: '文の再現率',
      metricClause: '節のカバー率',
      nextReview: '次の復習',
      missed: '書き出せなかった節',
      diff: '差分',
      diffHint: '赤は抜けや誤り、緑はあなたが追加した部分です。',
      again: 'もう一度書き出し',
      done: '今日に戻る',
      addArticle: '新しい文章',
      fTitle: 'タイトル',
      fContent: '本文',
      fTags: 'タグ（任意、カンマ区切り）',
      saveEdit: '変更を保存',
      delete: '削除',
      edit: '編集',
      recall: '書き出し',
      search: 'タイトル・本文・タグを検索…',
      stage: '段階',
      last: '前回',
      never: 'なし',
      historyEmpty: 'まだ書き出しの記録がありません。',
      time: '日時',
      articleName: '文章',
      score: '適合度',
      duration: '所要時間',
      rung: '段階の変化',
      intervals: '復習間隔（日）',
      intervalsHint: 'カンマ区切り、例: 1, 3, 7, 21',
      strict: '句読点と空白も判定に含める',
      badgeSetting: 'サイドバーの件数バッジ',
      badgeHint: 'Reciteアイコンに復習が必要な文章の件数を表示します。オフにすると数字は表示されません。',
      badgeToggle: '要復習の件数を表示',
      settingsHint: '90%以上で1段階アップ、70–89%は据え置き、50–69%は1段階ダウン、50%未満は6時間後にリセット。',
      statePath: 'データファイル',
      saved: '保存しました',
      saveSettings: '設定を保存',
      add: '追加',
      cancelAdd: 'キャンセル',
      overdue: '期限超過',
      tomorrow: '明日',
      colon: '：',
      gradePerfect: '完全一致',
      gradeStrong: 'よくできた',
      gradeGood: 'ほぼ同じ',
      gradePass: '合格',
      gradeVague: 'あいまい',
      gradeBlank: 'ほぼ空',
      actionUp: '段階 {n} にアップ',
      actionStay: '段階 {n} のまま',
      actionShrink: '段階 {n} にダウン',
      actionReset: '6時間後に段階 1 から再開',
      moreDue: 'あと {n} 件が要復習',
      moreUpcoming: 'あと {n} 件',
      libEmpty: 'ライブラリは空です。',
      libAddFirst: '最初の文章を追加',
      libTrunc: '全 {n} 件のうち最初の 200 件を表示中 — 検索で絞り込めます。',
      metaDesc: 'DSH の中で自分だけの文章ライブラリを作り、エビングハウスの間隔で書き出し練習ができます。復習が必要な文章が一覧で表示され、記憶だけを頼りに本文を書き出すと、Recite が適合度を採点し、書き出せなかった節を指摘して、次の復習日を決めます。'
    };

    const FR = {
      title: 'Rappel',
      subtitle: "Rappel espacé · dictée · correspondance",
      nav: 'Rappel',
      tabToday: "Aujourd'hui",
      tabLibrary: 'Bibliothèque',
      tabHistory: 'Historique',
      tabSettings: 'Paramètres',
      loading: 'Chargement…',
      loadFailed: 'Impossible de charger les données',
      backToChat: 'Retour au chat',
      dueNow: 'À réviser',
      upcoming: '7 prochains jours',
      dueEmpty: 'Rien à réviser.',
      statDue: 'À réviser',
      statToday: "Fait aujourd'hui",
      statAvg: 'Correspondance moy.',
      start: 'Rappeler',
      cancel: 'Abandonner',
      skip: 'Je le sais',
      skipAsk: "Marquer comme mémorisé ? Cela saute la vérification et monte d'un palier.",
      skipConfirmBtn: 'Marquer mémorisé',
      skipped: 'Connu',
      skippedNote: 'Marqué comme mémorisé',
      deleteAsk: "Déplacer ce texte dans la corbeille ? L’historique est conservé.",
      deleteConfirm: 'Supprimer',
      submit: 'Vérifier',
      practiceHint: "Écrivez le texte de mémoire ; la ponctuation et les espaces sont ignorés.",
      needText: "Écrivez d'abord quelque chose",
      written: 'Écrit',
      chars: 'caractères',
      original: 'Original',
      yourText: 'Votre rappel',
      elapsed: 'Durée',
      metricChar: 'Correspondance des caractères',
      metricWord: 'Correspondance des mots',
      metricSentence: 'Rappel des phrases',
      metricClause: 'Couverture des propositions',
      nextReview: 'Prochaine révision',
      missed: 'Propositions manquées',
      diff: 'Diff',
      diffHint: 'Rouge : manqué ou faux. Vert : ajouté par vous.',
      again: 'Rappeler à nouveau',
      done: "Retour à aujourd'hui",
      addArticle: 'Nouveau texte',
      fTitle: 'Titre',
      fContent: 'Texte',
      fTags: 'Tags (facultatif, séparés par des virgules)',
      saveEdit: 'Enregistrer les modifications',
      delete: 'Supprimer',
      edit: 'Modifier',
      recall: 'Rappeler',
      search: 'Rechercher un titre, un texte ou des tags…',
      stage: 'Palier',
      last: 'Dernier',
      never: 'Jamais',
      historyEmpty: 'Aucune tentative de rappel pour le moment.',
      time: 'Date',
      articleName: 'Texte',
      score: 'Correspondance',
      duration: 'Durée',
      rung: 'Changement de palier',
      intervals: 'Intervalles de révision (jours)',
      intervalsHint: 'Séparés par des virgules, ex. 1, 3, 7, 21',
      strict: 'Compter la ponctuation et les espaces',
      badgeSetting: 'Badge de comptage dans la barre latérale',
      badgeHint: "Affiche combien de textes sont à réviser sur l'icône Recite ; désactivez pour masquer le nombre.",
      badgeToggle: 'Afficher le nombre à réviser',
      settingsHint: "≥90% monte d'un palier, 70–89% reste, 50–69% recule, <50% repart à 6 heures.",
      statePath: 'Fichier de données',
      saved: 'Enregistré',
      saveSettings: 'Enregistrer les paramètres',
      add: 'Ajouter',
      cancelAdd: 'Annuler',
      overdue: 'En retard',
      tomorrow: 'Demain',
      colon: ' : ',
      gradePerfect: 'Sans faute',
      gradeStrong: 'Très solide',
      gradeGood: 'Globalement là',
      gradePass: 'Passable',
      gradeVague: 'Flou',
      gradeBlank: 'À peine présent',
      actionUp: 'Passe au palier {n}',
      actionStay: 'Reste au palier {n}',
      actionShrink: 'Retour au palier {n}',
      actionReset: 'Repart au palier 1 dans 6 heures',
      moreDue: '{n} de plus à réviser',
      moreUpcoming: '{n} de plus',
      libEmpty: 'La bibliothèque est vide.',
      libAddFirst: 'Ajouter le premier texte',
      libTrunc: 'Affichage des 200 premiers sur {n} — utilisez la recherche pour affiner.',
      metaDesc: "Gardez votre propre bibliothèque de textes dans DeepSeek Harness et entraînez le rappel sur une échelle d'Ebbinghaus : la page liste ce qui est à réviser, vous tapez le texte de mémoire, et Recite évalue la correspondance, nomme les propositions manquées et planifie la prochaine révision."
    };

    const ES = {
      title: 'Repaso',
      subtitle: 'Repaso espaciado · dictado · coincidencia',
      nav: 'Repaso',
      tabToday: 'Hoy',
      tabLibrary: 'Biblioteca',
      tabHistory: 'Historial',
      tabSettings: 'Ajustes',
      loading: 'Cargando…',
      loadFailed: 'No se pudieron cargar los datos',
      backToChat: 'Volver al chat',
      dueNow: 'Pendientes ahora',
      upcoming: 'Próximos 7 días',
      dueEmpty: 'Nada pendiente.',
      statDue: 'Pendientes',
      statToday: 'Hechos hoy',
      statAvg: 'Coincidencia media',
      start: 'Repasar',
      cancel: 'Descartar',
      skip: 'Ya lo sé',
      skipAsk: '¿Marcar como memorizado? Se omite la comprobación y sube un nivel.',
      skipConfirmBtn: 'Marcar memorizado',
      skipped: 'Sabido',
      skippedNote: 'Marcado como memorizado',
      deleteAsk: '¿Mover este texto a la papelera? El historial se conserva.',
      deleteConfirm: 'Eliminar',
      submit: 'Comprobar',
      practiceHint: 'Escribe el texto de memoria; no se tienen en cuenta la puntuación ni los espacios.',
      needText: 'Escribe algo primero',
      written: 'Escrito',
      chars: 'caracteres',
      original: 'Original',
      yourText: 'Tu repaso',
      elapsed: 'Tiempo',
      metricChar: 'Coincidencia de caracteres',
      metricWord: 'Coincidencia de palabras',
      metricSentence: 'Recuerdo de frases',
      metricClause: 'Cobertura de cláusulas',
      nextReview: 'Próximo repaso',
      missed: 'Cláusulas omitidas',
      diff: 'Diferencias',
      diffHint: 'Rojo: omitido o incorrecto. Verde: añadido por ti.',
      again: 'Repasar otra vez',
      done: 'Volver a hoy',
      addArticle: 'Nuevo texto',
      fTitle: 'Título',
      fContent: 'Texto',
      fTags: 'Etiquetas (opcional, separadas por comas)',
      saveEdit: 'Guardar cambios',
      delete: 'Eliminar',
      edit: 'Editar',
      recall: 'Repasar',
      search: 'Buscar título, texto o etiquetas…',
      stage: 'Nivel',
      last: 'Último',
      never: 'Nunca',
      historyEmpty: 'Aún no hay intentos de repaso.',
      time: 'Fecha',
      articleName: 'Texto',
      score: 'Coincidencia',
      duration: 'Duración',
      rung: 'Cambio de nivel',
      intervals: 'Intervalos de repaso (días)',
      intervalsHint: 'Separados por comas, p. ej. 1, 3, 7, 21',
      strict: 'Contar puntuación y espacios',
      badgeSetting: 'Distintivo de recuento en la barra lateral',
      badgeHint: 'Muestra cuántos textos están pendientes en el icono de Recite; desactívalo para ocultar el número.',
      badgeToggle: 'Mostrar el recuento de pendientes',
      settingsHint: '≥90% sube un nivel, 70–89% se mantiene, 50–69% baja uno, <50% reinicia en 6 horas.',
      statePath: 'Archivo de datos',
      saved: 'Guardado',
      saveSettings: 'Guardar ajustes',
      add: 'Añadir',
      cancelAdd: 'Cancelar',
      overdue: 'Atrasado',
      tomorrow: 'Mañana',
      colon: ': ',
      gradePerfect: 'Perfecto',
      gradeStrong: 'Muy sólido',
      gradeGood: 'Casi completo',
      gradePass: 'Aceptable',
      gradeVague: 'Difuso',
      gradeBlank: 'Apenas nada',
      actionUp: 'Sube al nivel {n}',
      actionStay: 'Se mantiene en el nivel {n}',
      actionShrink: 'Baja al nivel {n}',
      actionReset: 'Reinicia en el nivel 1 en 6 horas',
      moreDue: '{n} más pendientes',
      moreUpcoming: '{n} más',
      libEmpty: 'La biblioteca está vacía.',
      libAddFirst: 'Añadir el primer texto',
      libTrunc: 'Mostrando los primeros 200 de {n}: usa la búsqueda para acotar.',
      metaDesc: 'Guarda tu propia biblioteca de textos en DeepSeek Harness y practica el repaso con una escala de Ebbinghaus: la página muestra lo pendiente, escribes el texto de memoria y Recite puntúa la coincidencia, señala las cláusulas omitidas y programa el próximo repaso.'
    };

    const PT = {
      title: 'Revisão',
      subtitle: 'Revisão espaçada · ditado · similaridade',
      nav: 'Revisão',
      tabToday: 'Hoje',
      tabLibrary: 'Biblioteca',
      tabHistory: 'Histórico',
      tabSettings: 'Configurações',
      loading: 'Carregando…',
      loadFailed: 'Não foi possível carregar os dados',
      backToChat: 'Voltar ao chat',
      dueNow: 'Pendentes agora',
      upcoming: 'Próximos 7 dias',
      dueEmpty: 'Nada pendente.',
      statDue: 'Pendentes',
      statToday: 'Feitos hoje',
      statAvg: 'Similaridade média',
      start: 'Revisar',
      cancel: 'Descartar',
      skip: 'Já sei',
      skipAsk: 'Marcar como memorizado? A verificação é ignorada e você sobe um nível.',
      skipConfirmBtn: 'Marcar memorizado',
      skipped: 'Sabido',
      skippedNote: 'Marcado como memorizado',
      deleteAsk: 'Mover este texto para a lixeira? O histórico é mantido.',
      deleteConfirm: 'Excluir',
      submit: 'Verificar',
      practiceHint: 'Escreva o texto de memória; pontuação e espaços não são considerados.',
      needText: 'Escreva algo primeiro',
      written: 'Escrito',
      chars: 'caracteres',
      original: 'Original',
      yourText: 'Sua revisão',
      elapsed: 'Tempo',
      metricChar: 'Similaridade de caracteres',
      metricWord: 'Similaridade de palavras',
      metricSentence: 'Lembrança de frases',
      metricClause: 'Cobertura de orações',
      nextReview: 'Próxima revisão',
      missed: 'Orações perdidas',
      diff: 'Diferenças',
      diffHint: 'Vermelho: perdido ou errado. Verde: adicionado por você.',
      again: 'Revisar de novo',
      done: 'Voltar para hoje',
      addArticle: 'Novo texto',
      fTitle: 'Título',
      fContent: 'Texto',
      fTags: 'Tags (opcional, separadas por vírgulas)',
      saveEdit: 'Salvar alterações',
      delete: 'Excluir',
      edit: 'Editar',
      recall: 'Revisar',
      search: 'Buscar título, texto ou tags…',
      stage: 'Nível',
      last: 'Última',
      never: 'Nunca',
      historyEmpty: 'Ainda não há tentativas de revisão.',
      time: 'Data',
      articleName: 'Texto',
      score: 'Similaridade',
      duration: 'Duração',
      rung: 'Mudança de nível',
      intervals: 'Intervalos de revisão (dias)',
      intervalsHint: 'Separados por vírgulas, ex.: 1, 3, 7, 21',
      strict: 'Contar pontuação e espaços',
      badgeSetting: 'Selo de contagem na barra lateral',
      badgeHint: 'Mostra quantos textos estão pendentes no ícone do Recite; desative para ocultar o número.',
      badgeToggle: 'Mostrar a contagem de pendentes',
      settingsHint: '≥90% sobe um nível, 70–89% permanece, 50–69% desce um, <50% reinicia em 6 horas.',
      statePath: 'Arquivo de dados',
      saved: 'Salvo',
      saveSettings: 'Salvar configurações',
      add: 'Adicionar',
      cancelAdd: 'Cancelar',
      overdue: 'Atrasado',
      tomorrow: 'Amanhã',
      colon: ': ',
      gradePerfect: 'Perfeito',
      gradeStrong: 'Muito sólido',
      gradeGood: 'Quase completo',
      gradePass: 'Aceitável',
      gradeVague: 'Difuso',
      gradeBlank: 'Quase nada',
      actionUp: 'Sobe para o nível {n}',
      actionStay: 'Permanece no nível {n}',
      actionShrink: 'Volta ao nível {n}',
      actionReset: 'Reinicia no nível 1 em 6 horas',
      moreDue: '{n} mais pendentes',
      moreUpcoming: '{n} mais',
      libEmpty: 'A biblioteca está vazia.',
      libAddFirst: 'Adicionar o primeiro texto',
      libTrunc: 'Mostrando os primeiros 200 de {n}: use a busca para refinar.',
      metaDesc: 'Guarde sua própria biblioteca de textos no DeepSeek Harness e pratique a revisão com uma escala de Ebbinghaus: a página lista o que está pendente, você digita o texto de memória e o Recite pontua a similaridade, aponta as orações perdidas e agenda a próxima revisão.'
    };

    const DE = {
      title: 'Wiederholung',
      subtitle: 'Verteiltes Erinnern · Diktat · Passung',
      nav: 'Wiederholung',
      tabToday: 'Heute',
      tabLibrary: 'Bibliothek',
      tabHistory: 'Verlauf',
      tabSettings: 'Einstellungen',
      loading: 'Wird geladen…',
      loadFailed: 'Daten konnten nicht geladen werden',
      backToChat: 'Zurück zum Chat',
      dueNow: 'Jetzt fällig',
      upcoming: 'Nächste 7 Tage',
      dueEmpty: 'Nichts ist fällig.',
      statDue: 'Fällig',
      statToday: 'Heute erledigt',
      statAvg: 'Ø Passung',
      start: 'Abrufen',
      cancel: 'Verwerfen',
      skip: 'Kenne ich',
      skipAsk: 'Als gelernt markieren? Das überspringt die Prüfung und geht eine Stufe hoch.',
      skipConfirmBtn: 'Als gelernt markieren',
      skipped: 'Gelernt',
      skippedNote: 'Als gelernt markiert',
      deleteAsk: 'Diesen Text in den Papierkorb verschieben? Der Verlauf bleibt erhalten.',
      deleteConfirm: 'Löschen',
      submit: 'Prüfen',
      practiceHint: 'Den Text aus dem Gedächtnis eingeben; Satzzeichen und Leerzeichen werden ignoriert.',
      needText: 'Zuerst etwas eingeben',
      written: 'Geschrieben',
      chars: 'Zeichen',
      original: 'Original',
      yourText: 'Eigene Wiedergabe',
      elapsed: 'Verstrichen',
      metricChar: 'Zeichen-Passung',
      metricWord: 'Wort-Passung',
      metricSentence: 'Satz-Wiedergabe',
      metricClause: 'Teilsatz-Abdeckung',
      nextReview: 'Nächste Wiederholung',
      missed: 'Fehlende Teilsätze',
      diff: 'Diff',
      diffHint: 'Rot: fehlt oder falsch. Grün: zusätzlich eingegeben.',
      again: 'Erneut abrufen',
      done: 'Zurück zu Heute',
      addArticle: 'Neuer Text',
      fTitle: 'Titel',
      fContent: 'Text',
      fTags: 'Tags (optional, durch Kommas getrennt)',
      saveEdit: 'Änderungen speichern',
      delete: 'Löschen',
      edit: 'Bearbeiten',
      recall: 'Abrufen',
      search: 'Titel, Text oder Tags suchen…',
      stage: 'Stufe',
      last: 'Zuletzt',
      never: 'Nie',
      historyEmpty: 'Noch keine Abrufversuche.',
      time: 'Zeit',
      articleName: 'Text',
      score: 'Passung',
      duration: 'Dauer',
      rung: 'Stufenwechsel',
      intervals: 'Wiederholungsintervalle (Tage)',
      intervalsHint: 'Durch Kommas getrennt, z. B. 1, 3, 7, 21',
      strict: 'Satzzeichen und Leerzeichen zählen',
      badgeSetting: 'Zähler-Badge in der Seitenleiste',
      badgeHint: 'Zeigt am Recite-Symbol, wie viele Texte fällig sind; ausschalten, um die Zahl zu verbergen.',
      badgeToggle: 'Fällige Anzahl anzeigen',
      settingsHint: '≥90% eine Stufe hoch, 70–89% bleibt, 50–69% eine Stufe zurück, <50% Neustart in 6 Stunden.',
      statePath: 'Datendatei',
      saved: 'Gespeichert',
      saveSettings: 'Einstellungen speichern',
      add: 'Hinzufügen',
      cancelAdd: 'Abbrechen',
      overdue: 'Überfällig',
      tomorrow: 'Morgen',
      colon: ': ',
      gradePerfect: 'Wortgetreu',
      gradeStrong: 'Sehr sicher',
      gradeGood: 'Fast vollständig',
      gradePass: 'Ausreichend',
      gradeVague: 'Vage',
      gradeBlank: 'Kaum vorhanden',
      actionUp: 'Hoch auf Stufe {n}',
      actionStay: 'Bleibt auf Stufe {n}',
      actionShrink: 'Zurück auf Stufe {n}',
      actionReset: 'Neustart auf Stufe 1 in 6 Stunden',
      moreDue: '{n} weitere fällig',
      moreUpcoming: '{n} weitere',
      libEmpty: 'Die Bibliothek ist leer.',
      libAddFirst: 'Ersten Text hinzufügen',
      libTrunc: 'Erste 200 von {n} angezeigt – Suche zum Eingrenzen nutzen.',
      metaDesc: 'Eigene Textsammlung in DeepSeek Harness anlegen und das Erinnern auf einer Ebbinghaus-Leiter üben: Die Seite zeigt, was fällig ist, der Text wird aus dem Gedächtnis eingegeben, und Recite bewertet die Passung, benennt fehlende Teilsätze und plant die nächste Wiederholung.'
    };

    const RU = {
      title: 'Повторение',
      subtitle: 'Интервальное повторение · диктант · совпадение',
      nav: 'Повторение',
      tabToday: 'Сегодня',
      tabLibrary: 'Библиотека',
      tabHistory: 'История',
      tabSettings: 'Настройки',
      loading: 'Загрузка…',
      loadFailed: 'Не удалось загрузить данные',
      backToChat: 'Назад в чат',
      dueNow: 'Сейчас к повторению',
      upcoming: 'Ближайшие 7 дней',
      dueEmpty: 'Ничего не нужно повторять.',
      statDue: 'К повторению',
      statToday: 'Сегодня выполнено',
      statAvg: 'Ср. совпадение',
      start: 'Вспомнить',
      cancel: 'Сбросить',
      skip: 'Знаю',
      skipAsk: 'Отметить как выученное? Проверка будет пропущена, ступень повысится.',
      skipConfirmBtn: 'Отметить выученным',
      skipped: 'Выучено',
      skippedNote: 'Отмечено как выученное',
      deleteAsk: 'Переместить этот текст в корзину? История сохранится.',
      deleteConfirm: 'Удалить',
      submit: 'Проверить',
      practiceHint: 'Напишите текст по памяти; знаки препинания и пробелы не учитываются.',
      needText: 'Сначала напишите что-нибудь',
      written: 'Написано',
      chars: 'симв.',
      original: 'Оригинал',
      yourText: 'Ваш текст',
      elapsed: 'Затрачено',
      metricChar: 'Совпадение символов',
      metricWord: 'Совпадение слов',
      metricSentence: 'Воспроизведение предложений',
      metricClause: 'Покрытие частей',
      nextReview: 'Следующее повторение',
      missed: 'Пропущенные части',
      diff: 'Сравнение',
      diffHint: 'Красный: пропущено или неверно. Зелёный: добавлено вами.',
      again: 'Вспомнить снова',
      done: 'К сегодняшнему',
      addArticle: 'Новый текст',
      fTitle: 'Название',
      fContent: 'Текст',
      fTags: 'Теги (необязательно, через запятую)',
      saveEdit: 'Сохранить изменения',
      delete: 'Удалить',
      edit: 'Изменить',
      recall: 'Вспомнить',
      search: 'Поиск по названию, тексту или тегам…',
      stage: 'Ступень',
      last: 'Последнее',
      never: 'Никогда',
      historyEmpty: 'Попыток ещё не было.',
      time: 'Время',
      articleName: 'Текст',
      score: 'Совпадение',
      duration: 'Длительность',
      rung: 'Смена ступени',
      intervals: 'Интервалы повторений (дни)',
      intervalsHint: 'Через запятую, например 1, 3, 7, 21',
      strict: 'Учитывать пунктуацию и пробелы',
      badgeSetting: 'Счётчик в боковой панели',
      badgeHint: 'Показывает на значке Recite число текстов к повторению; отключите, чтобы скрыть число.',
      badgeToggle: 'Показывать число к повторению',
      settingsHint: '≥90% — ступень выше, 70–89% — без изменений, 50–69% — ступень ниже, <50% — сброс через 6 часов.',
      statePath: 'Файл данных',
      saved: 'Сохранено',
      saveSettings: 'Сохранить настройки',
      add: 'Добавить',
      cancelAdd: 'Отмена',
      overdue: 'Просрочено',
      tomorrow: 'Завтра',
      colon: ': ',
      gradePerfect: 'Слово в слово',
      gradeStrong: 'Очень уверенно',
      gradeGood: 'В целом близко',
      gradePass: 'Сносно',
      gradeVague: 'Смутно',
      gradeBlank: 'Почти ничего',
      actionUp: 'Выше до ступени {n}',
      actionStay: 'Остаётся на ступени {n}',
      actionShrink: 'Назад на ступень {n}',
      actionReset: 'Сброс на ступень 1 через 6 часов',
      moreDue: 'Ещё {n} к повторению',
      moreUpcoming: 'Ещё {n}',
      libEmpty: 'Библиотека пуста.',
      libAddFirst: 'Добавить первый текст',
      libTrunc: 'Показаны первые 200 из {n} — сузьте поиском.',
      metaDesc: 'Своя библиотека текстов в DeepSeek Harness и тренировка памяти по лестнице Эббингауза: страница показывает, что пора повторять, вы вводите текст по памяти, а Recite оценивает совпадение, указывает пропущенные части и назначает следующее повторение.'
    };

    const DICTS = { zh: ZH, en: EN, ja: JA, fr: FR, es: ES, pt: PT, de: DE, ru: RU };

    /* Server error strings are stable English keys; translate them at the edge. */
    const ERROR_DICTS = {
      zh: { errNotFound: '找不到这篇文章', errTitleContent: '标题和正文不能为空', errIdText: '缺少 id 或默写内容', errId: '缺少 id' },
      en: { errNotFound: 'Article not found', errTitleContent: 'Title and text are required', errIdText: 'id and written text are required', errId: 'id is required' },
      ja: { errNotFound: '文章が見つかりません', errTitleContent: 'タイトルと本文は必須です', errIdText: 'id と書き出し内容が必要です', errId: 'id が必要です' },
      fr: { errNotFound: 'Texte introuvable', errTitleContent: 'Le titre et le texte sont requis', errIdText: 'id et texte requis', errId: 'id requis' },
      es: { errNotFound: 'Texto no encontrado', errTitleContent: 'Se requieren título y texto', errIdText: 'Se requieren id y texto', errId: 'Se requiere id' },
      pt: { errNotFound: 'Texto não encontrado', errTitleContent: 'Título e texto são obrigatórios', errIdText: 'id e texto são obrigatórios', errId: 'id é obrigatório' },
      de: { errNotFound: 'Text nicht gefunden', errTitleContent: 'Titel und Text sind erforderlich', errIdText: 'id und Text sind erforderlich', errId: 'id ist erforderlich' },
      ru: { errNotFound: 'Текст не найден', errTitleContent: 'Нужны название и текст', errIdText: 'Нужны id и текст', errId: 'Нужен id' }
    };
    Object.keys(ERROR_DICTS).forEach((id) => { if (DICTS[id]) Object.assign(DICTS[id], ERROR_DICTS[id]); });

    const EXTRA_I18N = {
      zh: {
        intervals: '复习时间表',
        intervalsHint: '前两项用 h，后面用 d，严格递增；可省略单位。例：12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: '备份与恢复',
        backupHint: '导出为 JSON 文件；导入默认合并，只有明确确认覆盖本地才会替换现有数据，并且会先自动保存一份原状态文件。',
        exportBackup: '导出备份',
        importBackup: '导入备份',
        exported: '备份文件已生成。',
        importInvalid: '这不是有效的 Recite 备份文件。',
        importSummary: '备份含 {n} 篇文章；本地现有 {m} 篇。',
        importMerge: '合并导入（保留本地）',
        importReplace: '覆盖本地…',
        importReplaceWarn: '覆盖会替换本地全部文章和默写记录，原 state.json 会先自动另存为备份文件。',
        importReplaceConfirm: '确认覆盖',
        importCancel: '取消导入',
        importDoneMerge: '已合并：新增 {added} 篇，改名保留 {renamed} 篇，跳过 {skipped} 篇。',
        importDoneReplace: '已用备份覆盖本地：共 {added} 篇文章，原数据已另存。',
        loadSamples: '载入示例文章',
        samplesLoaded: '已载入 {n} 篇示例文章。',
        samplesConflict: '文章库已有内容，示例没有导入。',
        errLibraryNotEmpty: '文章库不是空的，示例未导入',
        errBadBackup: '备份文件格式无效或已损坏',
        errSchedule: '格式不对：前两项用 h，后面用 d，且严格递增',
        errStateCorrupt: '状态文件损坏，已保留损坏副本并停止读取',
        errBodyTooLarge: '请求内容过大',
        errBackupTooLarge: '备份超出大小限制',
        errArticleTooLong: '文章正文超出长度限制',
        errRecallTooLong: '默写内容超出长度限制',
        fMode: '类型',
        modeText: '文章',
        modeFormula: '数学公式',
        fContentFormula: '公式（Markdown + LaTeX）',
        formulaPlaceholder: '例如：$E = mc^2$，块级公式用 $$...$$。支持标题、列表、表格等 Markdown。',
        formulaHint: '直接显示渲染后的原文，不需要输入；按掌握程度自评：熟记升档，有点模糊留档，还不会回到第 1 档。',
        formulaPreview: '预览',
        formulaStart: '开始背诵',
        errFormulaNoCheck: '数学公式通过“我已熟记”自评，不参与打分',
        errInvalidMode: '未知的文章类型',
        progressChoice: '正文或类型已修改，复习进度怎么处理？',
        keepProgress: '保留进度（只改错别字/排版）',
        resetProgress: '重置进度（从第 1 档重新开始）',
        resetProgressHint: '重置只影响当前档位和下次复习时间，历史记录会保留。',
        progressReset: '已保存修改，复习进度已重置。',
        revisions: '历史版本',
        viewRevision: '查看',
        restoreRevision: '恢复此版本',
        revisionLoaded: '已载入历史版本，点击「保存修改」后生效。',
        startRound: '开始今日复习',
        roundDone: '本轮复习完成，共完成 {n} 篇。',
        nextArticle: '下一篇',
        finishRound: '完成本轮',
        queuePosition: '第 {i} / {n} 篇',
        ratingFuzzy: '有点模糊',
        ratingUnknown: '还不会',
        fuzzyNote: '已标记为有点模糊，保持当前档位',
        unknownNote: '已标记为还不会，回到第 1 档',
        draftFound: '发现上次没提交的草稿',
        draftSaved: '草稿已保存于 {time}',
        draftContinue: '继续上次',
        draftRestart: '重新开始',
        draftStaleWarn: '文章正文后来被修改过，旧草稿可能和新内容对不上。',
        allArticles: '全部文章',
        allTypes: '全部类型',
        allTime: '全部时间',
        last7Days: '近 7 天',
        last30Days: '近 30 天',
        weekDone: '近 7 天完成',
        weekAvg: '近 7 天平均',
        forecastTitle: '未来 7 天到期',
        trendTitle: '各文章成绩趋势',
        weakTitle: '最常忘的分句',
        times: '{n} 次',
        noTrend: '还没有可分析的复习记录。',
        noWeak: '还没有漏句记录，完成一次有遗漏的默写后会出现在这里。',
        todayLabel: '今天',
        allTags: '全部标签',
        allStatus: '全部状态',
        statusDue: '已到期',
        statusUpcoming: '未到期',
        sortBy: '排序',
        sortDue: '到期时间',
        sortCreated: '创建时间',
        sortScore: '上次成绩',
        sortTitle: '标题',
        batchSelected: '已选 {n} 篇',
        batchAddTag: '加标签',
        batchRemoveTag: '移除标签',
        batchTrash: '移入回收站',
        batchDone: '已处理 {n} 篇',
        recycleBin: '回收站',
        restore: '恢复',
        purge: '彻底删除',
        purgeAsk: '彻底删除后无法恢复，历史记录会保留。',
        purgeConfirm: '确认彻底删除',
        emptyTrash: '清空回收站',
        emptyTrashAsk: '彻底删除回收站里的全部文章？历史记录会保留。',
        trashEmpty: '回收站是空的。',
        selectAll: '全选',
        noMatches: '没有符合条件的文章。'
      },
      en: {
        intervals: 'Review schedule',
        intervalsHint: 'First two in h, rest in d, strictly increasing; units optional. E.g. 12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: 'Backup & restore',
        backupHint: 'Export to a JSON file. Import merges by default; only an explicit overwrite replaces local data, after saving a copy of the old state file.',
        exportBackup: 'Export backup',
        importBackup: 'Import backup',
        exported: 'Backup file created.',
        importInvalid: 'This is not a valid Recite backup file.',
        importSummary: 'The backup contains {n} articles; the local library has {m}.',
        importMerge: 'Merge (keep local)',
        importReplace: 'Overwrite local…',
        importReplaceWarn: 'Overwriting replaces all local articles and recall records. The old state.json is saved automatically first.',
        importReplaceConfirm: 'Confirm overwrite',
        importCancel: 'Cancel import',
        importDoneMerge: 'Merged: {added} added, {renamed} kept under a new id, {skipped} skipped.',
        importDoneReplace: 'Local data overwritten from the backup: {added} articles. The old state was saved first.',
        loadSamples: 'Load sample articles',
        samplesLoaded: 'Loaded {n} sample articles.',
        samplesConflict: 'The library already has content; samples were not added.',
        errLibraryNotEmpty: 'The library is not empty; samples were not added.',
        errBadBackup: 'The backup file is invalid or damaged.',
        errSchedule: 'Invalid schedule: first two in h, rest in d, strictly increasing.',
        errStateCorrupt: 'The state file is corrupted; a copy was preserved and reading stopped.',
        errBodyTooLarge: 'The request is too large.',
        errBackupTooLarge: 'The backup exceeds the size limits.',
        errArticleTooLong: 'The article text is too long.',
        errRecallTooLong: 'The recall text is too long.',
        fMode: 'Type',
        modeText: 'Text',
        modeFormula: 'Math formula',
        fContentFormula: 'Formula (Markdown + LaTeX)',
        formulaPlaceholder: 'Example: $E = mc^2$; use $$...$$ for block formulas. Markdown headings, lists and tables are supported.',
        formulaHint: 'Shows the rendered original without typing. Rate yourself: I know it moves up, A bit fuzzy stays, Not yet returns to rung 1.',
        formulaPreview: 'Preview',
        formulaStart: 'Practice',
        errFormulaNoCheck: 'Formula articles are marked with "I know it" and are not graded.',
        errInvalidMode: 'Unknown article mode',
        progressChoice: 'Content or type changed. What should happen to the review schedule?',
        keepProgress: 'Keep progress (typos or layout only)',
        resetProgress: 'Reset progress (start again at rung 1)',
        resetProgressHint: 'Resetting changes only the current rung and next review; history is kept.',
        progressReset: 'Saved. Review progress was reset.',
        revisions: 'Previous versions',
        viewRevision: 'View',
        restoreRevision: 'Restore this version',
        revisionLoaded: 'Older version loaded. Click “Save changes” to apply.',
        startRound: 'Start today’s review',
        roundDone: 'Round complete — {n} articles reviewed.',
        nextArticle: 'Next',
        finishRound: 'Finish round',
        queuePosition: '{i} of {n}',
        ratingFuzzy: 'A bit fuzzy',
        ratingUnknown: 'Not yet',
        fuzzyNote: 'Marked as a bit fuzzy — same rung',
        unknownNote: 'Marked as not yet — back to rung 1',
        draftFound: 'An unsent draft from last time was found',
        draftSaved: 'Draft saved at {time}',
        draftContinue: 'Continue draft',
        draftRestart: 'Start over',
        draftStaleWarn: 'The article text was edited after this draft; it may no longer match the current content.',
        allArticles: 'All articles',
        allTypes: 'All types',
        allTime: 'All time',
        last7Days: 'Last 7 days',
        last30Days: 'Last 30 days',
        weekDone: 'Done · 7 days',
        weekAvg: 'Avg · 7 days',
        forecastTitle: 'Due · next 7 days',
        trendTitle: 'Score trends',
        weakTitle: 'Most-missed clauses',
        times: '{n}×',
        noTrend: 'No attempts to analyse yet.',
        noWeak: 'No missed clauses yet. They appear after a graded recall with omissions.',
        todayLabel: 'Today',
        allTags: 'All tags',
        allStatus: 'All statuses',
        statusDue: 'Due',
        statusUpcoming: 'Upcoming',
        sortBy: 'Sort',
        sortDue: 'Due time',
        sortCreated: 'Created',
        sortScore: 'Last score',
        sortTitle: 'Title',
        batchSelected: '{n} selected',
        batchAddTag: 'Add tags',
        batchRemoveTag: 'Remove tags',
        batchTrash: 'Move to trash',
        batchDone: 'Updated {n} articles',
        recycleBin: 'Trash',
        restore: 'Restore',
        purge: 'Delete forever',
        purgeAsk: 'Deleting forever cannot be undone. History is kept.',
        purgeConfirm: 'Delete forever',
        emptyTrash: 'Empty trash',
        emptyTrashAsk: 'Delete every article in the trash forever? History is kept.',
        trashEmpty: 'Trash is empty.',
        selectAll: 'Select all',
        noMatches: 'No articles match these filters.'
      },
      ja: {
        intervals: '復習スケジュール',
        intervalsHint: '最初の2項は h、以降は d で厳密に増加（単位省略可）。例：12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: 'バックアップと復元',
        backupHint: 'JSONファイルに書き出します。読み込みは既定で統合され、ローカルを上書きすると明示的に確認した場合のみ置き換えます。その前に元の状態ファイルを自動保存します。',
        exportBackup: 'バックアップを書き出す',
        importBackup: 'バックアップを読み込む',
        exported: 'バックアップファイルを作成しました。',
        importInvalid: '有効な Recite バックアップではありません。',
        importSummary: 'バックアップは {n} 件の文章、ローカルには {m} 件あります。',
        importMerge: '統合（ローカルを保持）',
        importReplace: 'ローカルを上書き…',
        importReplaceWarn: '上書きするとローカルの文章と記録がすべて置き換わります。元の state.json は先に自動保存されます。',
        importReplaceConfirm: '上書きを確認',
        importCancel: '読み込みを中止',
        importDoneMerge: '統合しました：追加 {added} 件、別IDで保持 {renamed} 件、スキップ {skipped} 件。',
        importDoneReplace: 'バックアップで上書きしました：{added} 件の文章。元のデータは保存済みです。',
        loadSamples: 'サンプル文章を読み込む',
        samplesLoaded: '{n} 件のサンプル文章を読み込みました。',
        samplesConflict: 'ライブラリにすでに内容があるため、サンプルは追加されませんでした。',
        errLibraryNotEmpty: 'ライブラリが空ではありません。サンプルは追加されませんでした。',
        errBadBackup: 'バックアップファイルが不正か破損しています。',
        errSchedule: '形式が正しくありません：最初の2項は h、以降は d で、厳密に増加させてください。',
        errStateCorrupt: '状態ファイルが破損しているため、壊れたファイルを保存して読み込みを停止しました。',
        errBodyTooLarge: 'リクエストが大きすぎます。',
        errBackupTooLarge: 'バックアップがサイズ制限を超えています。',
        errArticleTooLong: '本文が長すぎます。',
        errRecallTooLong: '書き出した内容が長すぎます。',
        fMode: '種類',
        modeText: '文章',
        modeFormula: '数式',
        fContentFormula: '数式（Markdown + LaTeX）',
        formulaPlaceholder: '例：$E = mc^2$。ブロック数式は $$...$$。Markdown の見出し・リスト・表にも対応。',
        formulaHint: 'レンダリングした原文を表示します。入力は不要です。自己評価：覚えた＝昇格、少し曖昧＝現状維持、まだ覚えていない＝第1段階に戻る。',
        formulaPreview: 'プレビュー',
        formulaStart: '暗記する',
        errFormulaNoCheck: '数式は「覚えた」で自己評価するため採点しません。',
        errInvalidMode: '不明な記事タイプ',
        progressChoice: '本文または種類が変更されました。復習の進捗はどうしますか？',
        keepProgress: '進捗を保持（誤字・レイアウトのみ修正）',
        resetProgress: '進捗をリセット（第1段階からやり直す）',
        resetProgressHint: 'リセットは現在の段階と次回の復習日時のみに影響します。履歴は保持されます。',
        progressReset: '変更を保存し、復習の進捗をリセットしました。',
        revisions: '過去のバージョン',
        viewRevision: '表示',
        restoreRevision: 'このバージョンを復元',
        revisionLoaded: '過去のバージョンを読み込みました。「変更を保存」で反映されます。',
        startRound: '今日の復習を始める',
        roundDone: '今回の復習が完了しました（{n} 件）。',
        nextArticle: '次へ',
        finishRound: '今回を終える',
        queuePosition: '{i} / {n} 件目',
        ratingFuzzy: '少し曖昧',
        ratingUnknown: 'まだ覚えていない',
        fuzzyNote: '少し曖昧として記録しました。現在の段階を維持します',
        unknownNote: 'まだ覚えていないとして記録しました。第1段階に戻ります',
        draftFound: '前回の未提出の下書きが見つかりました',
        draftSaved: '下書きを {time} に保存しました',
        draftContinue: '前回の続きから',
        draftRestart: '最初から',
        draftStaleWarn: 'この下書きのあとに本文が変更されました。現在の内容と合わない可能性があります。',
        allArticles: 'すべての文章',
        allTypes: 'すべての種類',
        allTime: 'すべての期間',
        last7Days: '過去 7 日',
        last30Days: '過去 30 日',
        weekDone: '7 日間の完了',
        weekAvg: '7 日間の平均',
        forecastTitle: '今後 7 日の期限',
        trendTitle: '記事ごとの成績推移',
        weakTitle: 'よく忘れる文節',
        times: '{n} 回',
        noTrend: '分析できる復習記録がまだありません。',
        noWeak: 'まだ漏れた文節の記録がありません。漏れのある採点後にここへ表示されます。',
        todayLabel: '今日',
        allTags: 'すべてのタグ',
        allStatus: 'すべての状態',
        statusDue: '期限切れ',
        statusUpcoming: '未到期',
        sortBy: '並び替え',
        sortDue: '期限順',
        sortCreated: '作成日順',
        sortScore: '前回の成績',
        sortTitle: 'タイトル',
        batchSelected: '{n} 件選択中',
        batchAddTag: 'タグを追加',
        batchRemoveTag: 'タグを削除',
        batchTrash: 'ゴミ箱へ移動',
        batchDone: '{n} 件を処理しました',
        recycleBin: 'ゴミ箱',
        restore: '復元',
        purge: '完全に削除',
        purgeAsk: '完全に削除すると元に戻せません。履歴は保持されます。',
        purgeConfirm: '完全に削除する',
        emptyTrash: 'ゴミ箱を空にする',
        emptyTrashAsk: 'ゴミ箱内のすべての文章を完全に削除しますか？履歴は保持されます。',
        trashEmpty: 'ゴミ箱は空です。',
        selectAll: 'すべて選択',
        noMatches: '条件に合う文章がありません。'
      },
      fr: {
        intervals: 'Calendrier de révision',
        intervalsHint: 'Deux premières entrées en h, les suivantes en d, strictement croissantes ; unités facultatives. Ex. 12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: 'Sauvegarde et restauration',
        backupHint: 'Exporte vers un fichier JSON. L’import fusionne par défaut ; seul un écrasement confirmé remplace les données locales, après une copie automatique de l’ancien fichier d’état.',
        exportBackup: 'Exporter la sauvegarde',
        importBackup: 'Importer une sauvegarde',
        exported: 'Fichier de sauvegarde créé.',
        importInvalid: 'Ce fichier n’est pas une sauvegarde Recite valide.',
        importSummary: 'La sauvegarde contient {n} articles ; la bibliothèque locale en a {m}.',
        importMerge: 'Fusionner (garder le local)',
        importReplace: 'Écraser le local…',
        importReplaceWarn: 'L’écrasement remplace tous les articles et l’historique locaux. L’ancien state.json est d’abord sauvegardé automatiquement.',
        importReplaceConfirm: 'Confirmer l’écrasement',
        importCancel: 'Annuler l’import',
        importDoneMerge: 'Fusion terminée : {added} ajoutés, {renamed} conservés sous un nouvel id, {skipped} ignorés.',
        importDoneReplace: 'Données locales remplacées : {added} articles. L’ancien état a été sauvegardé.',
        loadSamples: 'Charger des articles d’exemple',
        samplesLoaded: '{n} articles d’exemple chargés.',
        samplesConflict: 'La bibliothèque contient déjà des éléments ; les exemples n’ont pas été ajoutés.',
        errLibraryNotEmpty: 'La bibliothèque n’est pas vide ; les exemples n’ont pas été ajoutés.',
        errBadBackup: 'Le fichier de sauvegarde est invalide ou endommagé.',
        errSchedule: 'Format invalide : deux premières entrées en h, les suivantes en d, strictement croissantes.',
        errStateCorrupt: 'Le fichier d’état est corrompu ; une copie a été conservée et la lecture a été arrêtée.',
        errBodyTooLarge: 'La requête est trop volumineuse.',
        errBackupTooLarge: 'La sauvegarde dépasse les limites de taille.',
        errArticleTooLong: 'Le texte de l’article est trop long.',
        errRecallTooLong: 'Le texte de rappel est trop long.',
        fMode: 'Type',
        modeText: 'Texte',
        modeFormula: 'Formule mathématique',
        fContentFormula: 'Formule (Markdown + LaTeX)',
        formulaPlaceholder: 'Exemple : $E = mc^2$ ; utilisez $$...$$ pour un bloc. Les titres, listes et tableaux Markdown sont pris en charge.',
        formulaHint: 'Affiche l’original rendu sans rien saisir. Auto-évaluation : « Je le sais » monte d’un niveau, « Un peu flou » reste, « Pas encore » revient au niveau 1.',
        formulaPreview: 'Aperçu',
        formulaStart: 'Réviser',
        errFormulaNoCheck: 'Les formules sont marquées « Je le sais » et ne sont pas notées.',
        errInvalidMode: 'Type d’article inconnu',
        progressChoice: 'Le contenu ou le type a changé. Que faire de la progression ?',
        keepProgress: 'Conserver la progression (fautes ou mise en forme uniquement)',
        resetProgress: 'Réinitialiser la progression (repartir au niveau 1)',
        resetProgressHint: 'La réinitialisation ne change que le niveau actuel et la prochaine révision ; l’historique est conservé.',
        progressReset: 'Modifications enregistrées ; progression réinitialisée.',
        revisions: 'Versions précédentes',
        viewRevision: 'Voir',
        restoreRevision: 'Restaurer cette version',
        revisionLoaded: 'Ancienne version chargée. Cliquez sur « Enregistrer les modifications » pour l’appliquer.',
        startRound: 'Commencer la révision du jour',
        roundDone: 'Série terminée — {n} articles révisés.',
        nextArticle: 'Suivant',
        finishRound: 'Terminer la série',
        queuePosition: '{i} sur {n}',
        ratingFuzzy: 'Un peu flou',
        ratingUnknown: 'Pas encore',
        fuzzyNote: 'Marqué comme un peu flou — même niveau',
        unknownNote: 'Marqué comme pas encore — retour au niveau 1',
        draftFound: 'Un brouillon non envoyé a été trouvé',
        draftSaved: 'Brouillon enregistré à {time}',
        draftContinue: 'Continuer le brouillon',
        draftRestart: 'Recommencer',
        draftStaleWarn: 'Le texte de l’article a été modifié après ce brouillon ; il risque de ne plus correspondre.',
        allArticles: 'Tous les articles',
        allTypes: 'Tous les types',
        allTime: 'Toute la période',
        last7Days: '7 derniers jours',
        last30Days: '30 derniers jours',
        weekDone: 'Fait · 7 jours',
        weekAvg: 'Moy. · 7 jours',
        forecastTitle: 'Échéances · 7 jours',
        trendTitle: 'Tendance des scores',
        weakTitle: 'Propositions les plus oubliées',
        times: '{n}×',
        noTrend: 'Aucun essai à analyser pour l’instant.',
        noWeak: 'Aucune proposition oubliée enregistrée. Elles apparaissent après un rappel noté avec des omissions.',
        todayLabel: 'Aujourd’hui',
        allTags: 'Tous les tags',
        allStatus: 'Tous les statuts',
        statusDue: 'À réviser',
        statusUpcoming: 'À venir',
        sortBy: 'Trier',
        sortDue: 'Échéance',
        sortCreated: 'Création',
        sortScore: 'Dernier score',
        sortTitle: 'Titre',
        batchSelected: '{n} sélectionnés',
        batchAddTag: 'Ajouter tags',
        batchRemoveTag: 'Retirer tags',
        batchTrash: 'Mettre à la corbeille',
        batchDone: '{n} articles traités',
        recycleBin: 'Corbeille',
        restore: 'Restaurer',
        purge: 'Supprimer définitivement',
        purgeAsk: 'La suppression définitive est irréversible. L’historique est conservé.',
        purgeConfirm: 'Supprimer définitivement',
        emptyTrash: 'Vider la corbeille',
        emptyTrashAsk: 'Supprimer définitivement tous les articles de la corbeille ? L’historique est conservé.',
        trashEmpty: 'La corbeille est vide.',
        selectAll: 'Tout sélectionner',
        noMatches: 'Aucun article ne correspond à ces filtres.'
      },
      es: {
        intervals: 'Calendario de repaso',
        intervalsHint: 'Primeras dos en h, resto en d, estrictamente crecientes; unidades opcionales. Ej. 12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: 'Copia y restauración',
        backupHint: 'Exporta a un archivo JSON. Al importar se fusiona por defecto; solo una sobrescritura confirmada reemplaza los datos locales, tras guardar automáticamente una copia del estado anterior.',
        exportBackup: 'Exportar copia',
        importBackup: 'Importar copia',
        exported: 'Archivo de copia creado.',
        importInvalid: 'Este archivo no es una copia válida de Recite.',
        importSummary: 'La copia tiene {n} artículos; la biblioteca local tiene {m}.',
        importMerge: 'Fusionar (conservar local)',
        importReplace: 'Sobrescribir local…',
        importReplaceWarn: 'Sobrescribir reemplaza todos los artículos y el historial locales. El archivo state.json anterior se guarda primero automáticamente.',
        importReplaceConfirm: 'Confirmar sobrescritura',
        importCancel: 'Cancelar importación',
        importDoneMerge: 'Fusión lista: {added} añadidos, {renamed} conservados con nuevo id, {skipped} omitidos.',
        importDoneReplace: 'Datos locales reemplazados: {added} artículos. El estado anterior se guardó primero.',
        loadSamples: 'Cargar artículos de ejemplo',
        samplesLoaded: 'Se cargaron {n} artículos de ejemplo.',
        samplesConflict: 'La biblioteca ya tiene contenido; no se añadieron los ejemplos.',
        errLibraryNotEmpty: 'La biblioteca no está vacía; no se añadieron los ejemplos.',
        errBadBackup: 'El archivo de copia no es válido o está dañado.',
        errSchedule: 'Formato no válido: las dos primeras en h, el resto en d, estrictamente crecientes.',
        errStateCorrupt: 'El archivo de estado está dañado; se guardó una copia y se detuvo la lectura.',
        errBodyTooLarge: 'La solicitud es demasiado grande.',
        errBackupTooLarge: 'La copia de seguridad supera los límites de tamaño.',
        errArticleTooLong: 'El texto del artículo es demasiado largo.',
        errRecallTooLong: 'El texto de recuerdo es demasiado largo.',
        fMode: 'Tipo',
        modeText: 'Texto',
        modeFormula: 'Fórmula matemática',
        fContentFormula: 'Fórmula (Markdown + LaTeX)',
        formulaPlaceholder: 'Ejemplo: $E = mc^2$; usa $$...$$ para fórmulas en bloque. Se admiten encabezados, listas y tablas Markdown.',
        formulaHint: 'Muestra el original renderizado sin escribir. Autoevalúate: «Ya lo sé» sube, «Algo difuso» se queda, «Aún no» vuelve al nivel 1.',
        formulaPreview: 'Vista previa',
        formulaStart: 'Practicar',
        errFormulaNoCheck: 'Las fórmulas se marcan con «Ya lo sé» y no se puntúan.',
        errInvalidMode: 'Tipo de artículo desconocido',
        progressChoice: 'El contenido o el tipo cambió. ¿Qué hacer con el progreso de repaso?',
        keepProgress: 'Mantener progreso (solo erratas o formato)',
        resetProgress: 'Reiniciar progreso (empezar de nuevo en el nivel 1)',
        resetProgressHint: 'Reiniciar solo cambia el nivel actual y el próximo repaso; el historial se conserva.',
        progressReset: 'Cambios guardados; progreso de repaso reiniciado.',
        revisions: 'Versiones anteriores',
        viewRevision: 'Ver',
        restoreRevision: 'Restaurar esta versión',
        revisionLoaded: 'Versión anterior cargada. Pulsa «Guardar cambios» para aplicarla.',
        startRound: 'Empezar el repaso de hoy',
        roundDone: 'Ronda completada: {n} artículos repasados.',
        nextArticle: 'Siguiente',
        finishRound: 'Terminar ronda',
        queuePosition: '{i} de {n}',
        ratingFuzzy: 'Algo difuso',
        ratingUnknown: 'Aún no',
        fuzzyNote: 'Marcado como algo difuso; mantienes el nivel',
        unknownNote: 'Marcado como aún no; vuelves al nivel 1',
        draftFound: 'Se encontró un borrador sin enviar',
        draftSaved: 'Borrador guardado a las {time}',
        draftContinue: 'Continuar borrador',
        draftRestart: 'Empezar de nuevo',
        draftStaleWarn: 'El texto del artículo cambió después de este borrador; puede que ya no coincida.',
        allArticles: 'Todos los artículos',
        allTypes: 'Todos los tipos',
        allTime: 'Todo el tiempo',
        last7Days: 'Últimos 7 días',
        last30Days: 'Últimos 30 días',
        weekDone: 'Hechos · 7 días',
        weekAvg: 'Media · 7 días',
        forecastTitle: 'Próximos 7 días',
        trendTitle: 'Tendencia de notas',
        weakTitle: 'Cláusulas más olvidadas',
        times: '{n}×',
        noTrend: 'Aún no hay intentos que analizar.',
        noWeak: 'Aún no hay cláusulas olvidadas; aparecen tras un recuerdo calificado con omisiones.',
        todayLabel: 'Hoy',
        allTags: 'Todas las etiquetas',
        allStatus: 'Todos los estados',
        statusDue: 'Pendientes',
        statusUpcoming: 'Próximos',
        sortBy: 'Ordenar',
        sortDue: 'Vencimiento',
        sortCreated: 'Creación',
        sortScore: 'Última nota',
        sortTitle: 'Título',
        batchSelected: '{n} seleccionados',
        batchAddTag: 'Añadir etiquetas',
        batchRemoveTag: 'Quitar etiquetas',
        batchTrash: 'Mover a papelera',
        batchDone: '{n} artículos actualizados',
        recycleBin: 'Papelera',
        restore: 'Restaurar',
        purge: 'Eliminar para siempre',
        purgeAsk: 'Eliminar para siempre no se puede deshacer. El historial se conserva.',
        purgeConfirm: 'Eliminar para siempre',
        emptyTrash: 'Vaciar papelera',
        emptyTrashAsk: '¿Eliminar para siempre todos los artículos de la papelera? El historial se conserva.',
        trashEmpty: 'La papelera está vacía.',
        selectAll: 'Seleccionar todo',
        noMatches: 'Ningún artículo coincide con estos filtros.'
      },
      pt: {
        intervals: 'Agenda de revisão',
        intervalsHint: 'Duas primeiras em h, demais em d, estritamente crescentes; unidades opcionais. Ex.: 12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: 'Backup e restauração',
        backupHint: 'Exporta para um arquivo JSON. A importação mescla por padrão; só uma substituição confirmada troca os dados locais, depois de salvar automaticamente uma cópia do arquivo de estado anterior.',
        exportBackup: 'Exportar backup',
        importBackup: 'Importar backup',
        exported: 'Arquivo de backup criado.',
        importInvalid: 'Este arquivo não é um backup válido do Recite.',
        importSummary: 'O backup contém {n} artigos; a biblioteca local tem {m}.',
        importMerge: 'Mesclar (manter local)',
        importReplace: 'Substituir local…',
        importReplaceWarn: 'Substituir apaga todos os artigos e registros locais. O state.json anterior é salvo automaticamente antes.',
        importReplaceConfirm: 'Confirmar substituição',
        importCancel: 'Cancelar importação',
        importDoneMerge: 'Mesclagem concluída: {added} adicionados, {renamed} mantidos com novo id, {skipped} ignorados.',
        importDoneReplace: 'Dados locais substituídos: {added} artigos. O estado anterior foi salvo.',
        loadSamples: 'Carregar artigos de exemplo',
        samplesLoaded: '{n} artigos de exemplo carregados.',
        samplesConflict: 'A biblioteca já tem conteúdo; os exemplos não foram adicionados.',
        errLibraryNotEmpty: 'A biblioteca não está vazia; os exemplos não foram adicionados.',
        errBadBackup: 'O arquivo de backup é inválido ou está danificado.',
        errSchedule: 'Formato inválido: as duas primeiras em h, as demais em d, estritamente crescentes.',
        errStateCorrupt: 'O arquivo de estado está corrompido; uma cópia foi preservada e a leitura foi interrompida.',
        errBodyTooLarge: 'A requisição é grande demais.',
        errBackupTooLarge: 'O backup excede os limites de tamanho.',
        errArticleTooLong: 'O texto do artigo é longo demais.',
        errRecallTooLong: 'O texto de recordação é longo demais.',
        fMode: 'Tipo',
        modeText: 'Texto',
        modeFormula: 'Fórmula matemática',
        fContentFormula: 'Fórmula (Markdown + LaTeX)',
        formulaPlaceholder: 'Exemplo: $E = mc^2$; use $$...$$ para fórmulas em bloco. Títulos, listas e tabelas Markdown são aceitos.',
        formulaHint: 'Mostra o original renderizado sem digitar. Autoavalie-se: "Já sei" sobe, "Um pouco vago" fica, "Ainda não" volta ao nível 1.',
        formulaPreview: 'Prévia',
        formulaStart: 'Praticar',
        errFormulaNoCheck: 'Fórmulas são marcadas com "Já sei" e não são pontuadas.',
        errInvalidMode: 'Tipo de artigo desconhecido',
        progressChoice: 'O conteúdo ou o tipo mudou. O que fazer com o progresso da revisão?',
        keepProgress: 'Manter progresso (apenas erros ou formatação)',
        resetProgress: 'Reiniciar progresso (começar de novo no nível 1)',
        resetProgressHint: 'Reiniciar altera apenas o nível atual e a próxima revisão; o histórico é mantido.',
        progressReset: 'Alterações salvas; progresso da revisão reiniciado.',
        revisions: 'Versões anteriores',
        viewRevision: 'Ver',
        restoreRevision: 'Restaurar esta versão',
        revisionLoaded: 'Versão anterior carregada. Clique em "Salvar alterações" para aplicar.',
        startRound: 'Começar a revisão de hoje',
        roundDone: 'Rodada concluída — {n} artigos revisados.',
        nextArticle: 'Próximo',
        finishRound: 'Concluir rodada',
        queuePosition: '{i} de {n}',
        ratingFuzzy: 'Um pouco vago',
        ratingUnknown: 'Ainda não',
        fuzzyNote: 'Marcado como um pouco vago — mesmo nível',
        unknownNote: 'Marcado como ainda não — de volta ao nível 1',
        draftFound: 'Foi encontrado um rascunho não enviado',
        draftSaved: 'Rascunho salvo às {time}',
        draftContinue: 'Continuar rascunho',
        draftRestart: 'Começar de novo',
        draftStaleWarn: 'O texto do artigo mudou depois deste rascunho; pode não corresponder ao conteúdo atual.',
        allArticles: 'Todos os artigos',
        allTypes: 'Todos os tipos',
        allTime: 'Todo o período',
        last7Days: 'Últimos 7 dias',
        last30Days: 'Últimos 30 dias',
        weekDone: 'Feitos · 7 dias',
        weekAvg: 'Média · 7 dias',
        forecastTitle: 'Próximos 7 dias',
        trendTitle: 'Tendência de notas',
        weakTitle: 'Orações mais esquecidas',
        times: '{n}×',
        noTrend: 'Ainda não há tentativas para analisar.',
        noWeak: 'Ainda não há orações esquecidas; elas aparecem após uma recordação avaliada com omissões.',
        todayLabel: 'Hoje',
        allTags: 'Todas as tags',
        allStatus: 'Todos os estados',
        statusDue: 'Pendentes',
        statusUpcoming: 'Futuros',
        sortBy: 'Ordenar',
        sortDue: 'Vencimento',
        sortCreated: 'Criação',
        sortScore: 'Última nota',
        sortTitle: 'Título',
        batchSelected: '{n} selecionados',
        batchAddTag: 'Adicionar tags',
        batchRemoveTag: 'Remover tags',
        batchTrash: 'Mover para lixeira',
        batchDone: '{n} artigos atualizados',
        recycleBin: 'Lixeira',
        restore: 'Restaurar',
        purge: 'Excluir para sempre',
        purgeAsk: 'Excluir para sempre não pode ser desfeito. O histórico é mantido.',
        purgeConfirm: 'Excluir para sempre',
        emptyTrash: 'Esvaziar lixeira',
        emptyTrashAsk: 'Excluir para sempre todos os artigos da lixeira? O histórico é mantido.',
        trashEmpty: 'A lixeira está vazia.',
        selectAll: 'Selecionar tudo',
        noMatches: 'Nenhum artigo corresponde a estes filtros.'
      },
      de: {
        intervals: 'Wiederholungsplan',
        intervalsHint: 'Erste zwei in h, danach d, streng aufsteigend; Einheiten optional. Z. B. 12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: 'Sicherung & Wiederherstellung',
        backupHint: 'Exportiert in eine JSON-Datei. Der Import führt standardmäßig zusammen; nur ein ausdrücklich bestätigtes Überschreiben ersetzt lokale Daten und sichert vorher automatisch die alte Zustandsdatei.',
        exportBackup: 'Sicherung exportieren',
        importBackup: 'Sicherung importieren',
        exported: 'Sicherungsdatei erstellt.',
        importInvalid: 'Dies ist keine gültige Recite-Sicherung.',
        importSummary: 'Die Sicherung enthält {n} Artikel; lokal sind {m} Artikel vorhanden.',
        importMerge: 'Zusammenführen (Lokales behalten)',
        importReplace: 'Lokal überschreiben…',
        importReplaceWarn: 'Überschreiben ersetzt alle lokalen Artikel und Aufzeichnungen. Die alte state.json wird zuvor automatisch gesichert.',
        importReplaceConfirm: 'Überschreiben bestätigen',
        importCancel: 'Import abbrechen',
        importDoneMerge: 'Zusammengeführt: {added} hinzugefügt, {renamed} mit neuer ID behalten, {skipped} übersprungen.',
        importDoneReplace: 'Lokale Daten ersetzt: {added} Artikel. Der alte Stand wurde zuerst gesichert.',
        loadSamples: 'Beispielartikel laden',
        samplesLoaded: '{n} Beispielartikel geladen.',
        samplesConflict: 'Die Bibliothek enthält bereits Inhalt; die Beispiele wurden nicht hinzugefügt.',
        errLibraryNotEmpty: 'Die Bibliothek ist nicht leer; die Beispiele wurden nicht hinzugefügt.',
        errBadBackup: 'Die Sicherungsdatei ist ungültig oder beschädigt.',
        errSchedule: 'Ungültiges Format: erste zwei in h, danach d, streng aufsteigend.',
        errStateCorrupt: 'Die Zustandsdatei ist beschädigt; eine Kopie wurde gesichert und das Lesen gestoppt.',
        errBodyTooLarge: 'Die Anfrage ist zu groß.',
        errBackupTooLarge: 'Die Sicherung überschreitet die Größenlimits.',
        errArticleTooLong: 'Der Artikeltext ist zu lang.',
        errRecallTooLong: 'Der Erinnerungstext ist zu lang.',
        fMode: 'Typ',
        modeText: 'Text',
        modeFormula: 'Formel',
        fContentFormula: 'Formel (Markdown + LaTeX)',
        formulaPlaceholder: 'Beispiel: $E = mc^2$; für Blockformeln $$...$$ verwenden. Markdown-Überschriften, Listen und Tabellen werden unterstützt.',
        formulaHint: 'Zeigt den gerenderten Originaltext ohne Eingabe. Selbsteinschätzung: „Kenne ich“ steigt auf, „Etwas unsicher“ bleibt, „Noch nicht“ geht zurück auf Stufe 1.',
        formulaPreview: 'Vorschau',
        formulaStart: 'Üben',
        errFormulaNoCheck: 'Formeln werden mit „Kenne ich“ selbst markiert und nicht bewertet.',
        errInvalidMode: 'Unbekannter Artikeltyp',
        progressChoice: 'Inhalt oder Typ geändert. Was soll mit dem Lernfortschritt passieren?',
        keepProgress: 'Fortschritt behalten (nur Tippfehler oder Layout)',
        resetProgress: 'Fortschritt zurücksetzen (wieder ab Stufe 1)',
        resetProgressHint: 'Zurücksetzen ändert nur die aktuelle Stufe und den nächsten Termin; der Verlauf bleibt erhalten.',
        progressReset: 'Gespeichert; Lernfortschritt zurückgesetzt.',
        revisions: 'Frühere Versionen',
        viewRevision: 'Ansehen',
        restoreRevision: 'Diese Version wiederherstellen',
        revisionLoaded: 'Ältere Version geladen. Klicke auf „Änderungen speichern“, um sie anzuwenden.',
        startRound: 'Heutige Wiederholung starten',
        roundDone: 'Runde abgeschlossen — {n} Artikel wiederholt.',
        nextArticle: 'Weiter',
        finishRound: 'Runde beenden',
        queuePosition: '{i} von {n}',
        ratingFuzzy: 'Etwas unsicher',
        ratingUnknown: 'Noch nicht',
        fuzzyNote: 'Als etwas unsicher markiert — gleiche Stufe',
        unknownNote: 'Als noch nicht markiert — zurück auf Stufe 1',
        draftFound: 'Ein ungesendeter Entwurf wurde gefunden',
        draftSaved: 'Entwurf gespeichert um {time}',
        draftContinue: 'Entwurf fortsetzen',
        draftRestart: 'Neu beginnen',
        draftStaleWarn: 'Der Artikeltext wurde nach diesem Entwurf geändert; er passt möglicherweise nicht mehr zum aktuellen Inhalt.',
        allArticles: 'Alle Artikel',
        allTypes: 'Alle Typen',
        allTime: 'Gesamter Zeitraum',
        last7Days: 'Letzte 7 Tage',
        last30Days: 'Letzte 30 Tage',
        weekDone: 'Erledigt · 7 Tage',
        weekAvg: 'Ø · 7 Tage',
        forecastTitle: 'Fällig · nächste 7 Tage',
        trendTitle: 'Punktverlauf',
        weakTitle: 'Häufig vergessene Teilsätze',
        times: '{n}×',
        noTrend: 'Noch keine Versuche zum Auswerten.',
        noWeak: 'Noch keine vergessenen Teilsätze. Sie erscheinen nach einer bewerteten Wiedergabe mit Auslassungen.',
        todayLabel: 'Heute',
        allTags: 'Alle Tags',
        allStatus: 'Alle Zustände',
        statusDue: 'Fällig',
        statusUpcoming: 'Demnächst',
        sortBy: 'Sortieren',
        sortDue: 'Fälligkeit',
        sortCreated: 'Erstellt',
        sortScore: 'Letzte Punktzahl',
        sortTitle: 'Titel',
        batchSelected: '{n} ausgewählt',
        batchAddTag: 'Tags hinzufügen',
        batchRemoveTag: 'Tags entfernen',
        batchTrash: 'In den Papierkorb',
        batchDone: '{n} Artikel bearbeitet',
        recycleBin: 'Papierkorb',
        restore: 'Wiederherstellen',
        purge: 'Endgültig löschen',
        purgeAsk: 'Endgültiges Löschen kann nicht rückgängig gemacht werden. Der Verlauf bleibt erhalten.',
        purgeConfirm: 'Endgültig löschen',
        emptyTrash: 'Papierkorb leeren',
        emptyTrashAsk: 'Alle Artikel im Papierkorb endgültig löschen? Der Verlauf bleibt erhalten.',
        trashEmpty: 'Der Papierkorb ist leer.',
        selectAll: 'Alle auswählen',
        noMatches: 'Keine Artikel entsprechen diesen Filtern.'
      },
      ru: {
        intervals: 'Расписание повторений',
        intervalsHint: 'Первые две в h, далее в d, строго по возрастанию; единицы можно опустить. Напр.: 12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d',
        backupTitle: 'Резервная копия и восстановление',
        backupHint: 'Экспорт в JSON-файл. Импорт по умолчанию объединяет данные; замена локальной библиотеки выполняется только после подтверждения, а старый state.json сначала автоматически сохраняется.',
        exportBackup: 'Экспортировать копию',
        importBackup: 'Импортировать копию',
        exported: 'Файл резервной копии создан.',
        importInvalid: 'Это не действительная резервная копия Recite.',
        importSummary: 'В копии {n} статей; локально сейчас {m}.',
        importMerge: 'Объединить (сохранить локальное)',
        importReplace: 'Заменить локальное…',
        importReplaceWarn: 'Замена удалит все локальные статьи и записи. Старый state.json сначала автоматически сохраняется.',
        importReplaceConfirm: 'Подтвердить замену',
        importCancel: 'Отменить импорт',
        importDoneMerge: 'Объединено: добавлено {added}, сохранено с новым id {renamed}, пропущено {skipped}.',
        importDoneReplace: 'Локальные данные заменены: статей — {added}. Прежнее состояние сохранено.',
        loadSamples: 'Загрузить примеры',
        samplesLoaded: 'Загружено примеров: {n}.',
        samplesConflict: 'В библиотеке уже есть материалы; примеры не добавлены.',
        errLibraryNotEmpty: 'Библиотека не пуста; примеры не добавлены.',
        errBadBackup: 'Файл резервной копии повреждён или не подходит.',
        errSchedule: 'Неверный формат: первые две записи в h, далее в d, строго по возрастанию.',
        errStateCorrupt: 'Файл состояния повреждён; копия сохранена, чтение остановлено.',
        errBodyTooLarge: 'Слишком большой запрос.',
        errBackupTooLarge: 'Резервная копия превышает допустимый размер.',
        errArticleTooLong: 'Текст статьи слишком длинный.',
        errRecallTooLong: 'Текст ответа слишком длинный.',
        fMode: 'Тип',
        modeText: 'Текст',
        modeFormula: 'Формула',
        fContentFormula: 'Формула (Markdown + LaTeX)',
        formulaPlaceholder: 'Пример: $E = mc^2$; для блочных формул используйте $$...$$. Поддерживаются заголовки, списки и таблицы Markdown.',
        formulaHint: 'Показывает готовый оригинал без ввода. Оцените себя: «Знаю» — выше, «Немного смутно» — тот же уровень, «Ещё не знаю» — назад на уровень 1.',
        formulaPreview: 'Предпросмотр',
        formulaStart: 'Повторить',
        errFormulaNoCheck: 'Формулы отмечаются вручную кнопкой «Знаю» и не оцениваются.',
        errInvalidMode: 'Неизвестный тип статьи',
        progressChoice: 'Текст или тип изменены. Что сделать с прогрессом повторения?',
        keepProgress: 'Сохранить прогресс (только опечатки или оформление)',
        resetProgress: 'Сбросить прогресс (начать заново с уровня 1)',
        resetProgressHint: 'Сброс меняет только текущий уровень и время следующего повторения; история сохраняется.',
        progressReset: 'Изменения сохранены; прогресс повторения сброшен.',
        revisions: 'Предыдущие версии',
        viewRevision: 'Просмотр',
        restoreRevision: 'Восстановить эту версию',
        revisionLoaded: 'Загружена старая версия. Нажмите «Сохранить изменения», чтобы применить её.',
        startRound: 'Начать повторение на сегодня',
        roundDone: 'Круг завершён — повторено статей: {n}.',
        nextArticle: 'Далее',
        finishRound: 'Завершить круг',
        queuePosition: '{i} из {n}',
        ratingFuzzy: 'Немного смутно',
        ratingUnknown: 'Ещё не знаю',
        fuzzyNote: 'Отмечено «немного смутно» — уровень сохранён',
        unknownNote: 'Отмечено «ещё не знаю» — возврат на уровень 1',
        draftFound: 'Найден неотправленный черновик',
        draftSaved: 'Черновик сохранён в {time}',
        draftContinue: 'Продолжить черновик',
        draftRestart: 'Начать заново',
        draftStaleWarn: 'Текст статьи изменился после этого черновика; он может не совпадать с текущим содержанием.',
        allArticles: 'Все статьи',
        allTypes: 'Все типы',
        allTime: 'За всё время',
        last7Days: 'Последние 7 дней',
        last30Days: 'Последние 30 дней',
        weekDone: 'Готово · 7 дней',
        weekAvg: 'Среднее · 7 дней',
        forecastTitle: 'Срок · 7 дней',
        trendTitle: 'Динамика оценок',
        weakTitle: 'Чаще всего забытые фразы',
        times: '{n}×',
        noTrend: 'Пока нет попыток для анализа.',
        noWeak: 'Пропущенных фраз пока нет. Они появятся после оценённого ответа с пропусками.',
        todayLabel: 'Сегодня',
        allTags: 'Все теги',
        allStatus: 'Все статусы',
        statusDue: 'К повторению',
        statusUpcoming: 'Запланировано',
        sortBy: 'Сортировка',
        sortDue: 'Срок',
        sortCreated: 'Создано',
        sortScore: 'Последняя оценка',
        sortTitle: 'Название',
        batchSelected: 'Выбрано: {n}',
        batchAddTag: 'Добавить теги',
        batchRemoveTag: 'Убрать теги',
        batchTrash: 'В корзину',
        batchDone: 'Обработано статей: {n}',
        recycleBin: 'Корзина',
        restore: 'Восстановить',
        purge: 'Удалить навсегда',
        purgeAsk: 'Удаление навсегда нельзя отменить. История сохранится.',
        purgeConfirm: 'Удалить навсегда',
        emptyTrash: 'Очистить корзину',
        emptyTrashAsk: 'Удалить навсегда все статьи из корзины? История сохранится.',
        trashEmpty: 'Корзина пуста.',
        selectAll: 'Выбрать все',
        noMatches: 'Нет статей, подходящих под фильтры.'
      }
    };
    Object.keys(EXTRA_I18N).forEach((id) => { if (DICTS[id]) Object.assign(DICTS[id], EXTRA_I18N[id]); });

    const SERVER_ERRORS = {
      'Article not found': 'errNotFound',
      'title and content are required': 'errTitleContent',
      'id and text are required': 'errIdText',
      'id is required': 'errId',
      'Library is not empty': 'errLibraryNotEmpty',
      'Not a valid Recite backup': 'errBadBackup',
      'Invalid review schedule': 'errSchedule',
      'State file is corrupted': 'errStateCorrupt',
      'Request body too large': 'errBodyTooLarge',
      'Backup exceeds limits': 'errBackupTooLarge',
      'Article is too long': 'errArticleTooLong',
      'Recall text is too long': 'errRecallTooLong',
      'Formula articles are marked as memorised, not graded': 'errFormulaNoCheck',
      'Invalid article mode': 'errInvalidMode'
    };

    let localeRef = null;
    let localeSnapshot = null;
    let dictsRegistered = false;
    let ctxRef = null;
    let themeRef = null;
    let colorScheme = 'light';
    let navDue = 0;
    let navBadgeOn = true;
    let navRefresh = null;
    let navRelabel = null;
    const runtimeListeners = new Set();

    function notifyRuntime() {
      runtimeListeners.forEach((fn) => {
        try { fn(); } catch { /* one listener must not stop the rest */ }
      });
    }

    function registerLocaleDicts() {
      if (!localeRef || !localeRef.register || dictsRegistered) return;
      Object.keys(DICTS).forEach((id) => {
        try { localeRef.register('recite', id, DICTS[id]); } catch { /* one bad locale must not stop the rest */ }
      });
      dictsRegistered = true;
    }

    /* The Client plugin loads immediately, so the locale service can register
     * after apply; resolve it lazily and retry until it is there. */
    function ensureLocaleService() {
      if (!localeRef && ctxRef && typeof ctxRef.get === 'function') {
        try {
          const svc = ctxRef.get('locale');
          if (svc && svc.getLocale) {
            localeRef = svc;
            try { localeSnapshot = svc.getLocale(); } catch { localeSnapshot = null; }
            registerLocaleDicts();
            return true;
          }
        } catch { /* keep the previous state */ }
      }
      return false;
    }

    function activeLocaleId() {
      ensureLocaleService();
      if (localeRef && localeRef.getLocale) {
        try {
          const snap = localeRef.getLocale();
          if (snap && typeof snap === 'object') {
            localeSnapshot = snap;
            if (snap.active) return String(snap.active);
            if (snap.id) return String(snap.id);
          }
        } catch { /* fall through to the cached snapshot */ }
      }
      if (localeSnapshot && localeSnapshot.active) return String(localeSnapshot.active);
      const lang = typeof document !== 'undefined' && document.documentElement ? document.documentElement.lang : '';
      if (lang) return String(lang);
      if (typeof navigator !== 'undefined' && navigator.language) return String(navigator.language);
      return 'zh';
    }

    function dictFor(locale) {
      const head = String(locale || '').toLowerCase().split(/[-_]/)[0];
      return DICTS[head] || DICTS.en;
    }

    function tr(key, params) {
      const dict = dictFor(activeLocaleId());
      let out = dict[key] != null ? dict[key] : (DICTS.en[key] != null ? DICTS.en[key] : key);
      if (params) {
        out = String(out).replace(/\{(\w+)\}/g, (m, name) => (params[name] != null ? String(params[name]) : m));
      }
      return out;
    }

    function errorText(message) {
      const key = SERVER_ERRORS[String(message || '')];
      return key ? tr(key) : String(message || '');
    }

    /* Re-render mounted views when the host locale or theme changes. */
    function useRuntimeSignal() {
      const [, setRev] = useState(0);
      useEffect(() => {
        const fn = () => setRev((n) => n + 1);
        runtimeListeners.add(fn);
        return () => { runtimeListeners.delete(fn); };
      }, []);
      return colorScheme;
    }

    /* ------------------------------------------------------------------ *
     * Styles — host tokens, page layout
     * ------------------------------------------------------------------ */
    const CSS = `
.rc-page{height:100%;overflow:auto;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#111);font-size:13px;line-height:1.55;color-scheme:inherit;}
.rc-wrap{max-width:880px;margin:0 auto;padding:28px 32px 48px;}
.rc-page-head{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px 12px;margin-bottom:20px;}
.rc-page-head h1{margin:0;font-size:18px;font-weight:600;line-height:1.3;}
.rc-page-head p{margin:2px 0 0;font-size:12px;color:var(--dsw-alias-label-secondary,#888);}
.rc-grow{flex:1;}
.rc-tabs{display:flex;flex-wrap:wrap;gap:4px 20px;border-bottom:1px solid var(--dsw-alias-border-l1,#e8e8e8);margin-bottom:18px;}
.rc-tab{position:relative;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#888);padding:0 0 10px;font:inherit;font-size:13px;cursor:pointer;}
.rc-tab:hover{color:var(--dsw-alias-label-primary,#111);}
.rc-tab.on{color:var(--dsw-alias-label-primary,#111);font-weight:500;}
.rc-tab.on::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--dsw-alias-label-primary,#111);border-radius:2px;}
 .rc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px;}
.rc-tile{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-tile b{display:block;font-size:20px;font-weight:600;line-height:1.2;}
.rc-tile span{font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);}
.rc-h{display:flex;align-items:baseline;gap:8px;margin:20px 0 8px;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary,#777);}
.rc-h:first-child{margin-top:0;}
.rc-h .n{font-weight:400;color:var(--dsw-alias-label-secondary,#999);}
.rc-h .ln{flex:1;height:1px;background:var(--dsw-alias-border-l1,#eee);margin-left:4px;}
.rc-item{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;padding:11px 12px;border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;margin-bottom:8px;background:var(--dsw-alias-bg-layer-1,#fff);}
.rc-item.over{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 40%,var(--dsw-alias-border-l1,#e8e8e8));}
.rc-item .main{flex:1 1 240px;min-width:0;}
.rc-item .main b{display:block;font-size:13.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rc-item .main span{display:block;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-top:1px;overflow-wrap:anywhere;}
.rc-pill{font-size:11px;line-height:1;padding:4px 8px;border-radius:6px;background:var(--dsw-alias-bg-layer-2,#f3f3f3);color:var(--dsw-alias-label-secondary,#777);white-space:nowrap;}
.rc-pill.bad{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 12%,transparent);color:var(--dsw-alias-state-error-primary,#e5484d);}
.rc-btn{display:inline-flex;align-items:center;gap:6px;max-width:100%;border:1px solid var(--dsw-alias-border-l1,#e0e0e0);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#111);border-radius:8px;padding:6px 12px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rc-btn:hover{background:var(--dsw-alias-bg-layer-2,#f7f7f7);}
.rc-btn.primary{background:var(--dsw-alias-brand-primary,#151517);border-color:transparent;color:var(--dsw-alias-bg-base,#fff);}
.rc-btn.primary:hover{opacity:.88;}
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
.rc-form{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:14px;margin-bottom:14px;background:var(--dsw-alias-bg-layer-2,#fafafa);scroll-margin-top:16px;}
.rc-round-start{padding:3px 10px;font-size:12px;font-weight:500;}
.rc-progress-choice{padding:10px;border:1px dashed var(--dsw-alias-border-l2,#ddd);border-radius:8px;background:var(--dsw-alias-bg-layer-1,#fff);}
.rc-rev-item{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:6px 0;border-top:1px solid var(--dsw-alias-border-l1,#eee);}
.rc-rev-meta{font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);overflow-wrap:anywhere;}
.rc-rev-preview{margin-top:8px;border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:8px;padding:10px;max-height:260px;overflow:auto;background:var(--dsw-alias-bg-layer-1,#fff);}
.rc-rev-preview .rc-formula{border:0;padding:0;}
.rc-rev-text{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:12.5px;line-height:1.75;}
.rc-draft-prompt{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:16px;background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-draft-prompt b{display:block;font-size:14px;}
.rc-filters{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;}
.rc-select{width:auto;min-width:130px;flex:0 1 auto;}
.rc-batch{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;margin-bottom:10px;border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:8px;background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-batch-input{width:180px;flex:1 1 140px;min-width:120px;padding:5px 8px;}
.rc-selectbar{display:flex;align-items:center;margin-bottom:8px;}
.rc-item-check{flex:0 0 auto;align-items:center;}
.rc-analytics-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;}
.rc-card{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:12px 14px;background:var(--dsw-alias-bg-layer-1,#fff);min-width:0;}
.rc-card-title{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary,#777);margin-bottom:10px;}
.rc-bars{display:flex;align-items:flex-end;gap:8px;min-height:92px;}
.rc-bar-col{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;}
.rc-bar-n{font-size:10.5px;color:var(--dsw-alias-label-secondary,#888);font-variant-numeric:tabular-nums;height:14px;}
.rc-bar{display:block;width:100%;max-width:26px;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4a6bff) 65%,transparent);}
.rc-bar-x{font-size:10px;color:var(--dsw-alias-label-secondary,#888);white-space:nowrap;}
.rc-trend-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:7px 0;border-top:1px solid var(--dsw-alias-border-l1,#f0f0f0);}
.rc-trend-row:first-of-type{border-top:0;}
.rc-trend-main{flex:1 1 160px;min-width:0;}
.rc-trend-main b{display:block;font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rc-trend-visual{display:flex;align-items:center;gap:6px;flex:0 1 auto;min-width:0;}
.rc-spark{width:96px;height:28px;display:block;overflow:visible;}
.rc-trend-last{font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;}
.rc-trend-pills{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;}
.rc-weak{padding:7px 0;border-top:1px solid var(--dsw-alias-border-l1,#f0f0f0);}
.rc-weak:first-of-type{border-top:0;}
.rc-weak-head{display:flex;align-items:flex-start;gap:8px;margin-bottom:3px;}
.rc-weak-text{flex:1;min-width:0;font-size:12.5px;overflow-wrap:anywhere;}
.rc-field{margin-bottom:10px;}
.rc-field label{display:block;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-bottom:4px;}
.rc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
.rc-muted{color:var(--dsw-alias-label-secondary,#888);font-size:11.5px;overflow-wrap:anywhere;}
.rc-practice-head{display:flex;align-items:center;gap:10px;margin-bottom:10px;}
.rc-practice-head b{flex:1;min-width:0;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rc-timer{margin-left:auto;font-variant-numeric:tabular-nums;font-size:12px;color:var(--dsw-alias-label-secondary,#888);border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:6px;padding:2px 8px;}
.rc-write{min-height:340px;}
.rc-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);}
.rc-score{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;padding:14px 16px;border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;margin-bottom:14px;}
.rc-score .num{font-size:38px;font-weight:650;line-height:1;font-variant-numeric:tabular-nums;}
.rc-score .num i{font-style:normal;font-size:14px;font-weight:400;color:var(--dsw-alias-label-secondary,#888);margin-left:2px;}
.rc-score .meta{flex:1;min-width:0;}
.rc-score .meta b{display:block;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rc-score .meta span{display:block;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);overflow-wrap:anywhere;}
.rc-metrics{display:grid;grid-template-columns:1fr 1fr;gap:10px 20px;margin-bottom:14px;}
.rc-metric .top{display:flex;justify-content:space-between;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-bottom:3px;}
.rc-metric .top b{color:var(--dsw-alias-label-primary,#111);font-weight:500;font-variant-numeric:tabular-nums;}
.rc-track{height:6px;border-radius:99px;background:var(--dsw-alias-bg-layer-2,#eee);overflow:hidden;}
.rc-track i{display:block;height:100%;border-radius:99px;background:var(--dsw-alias-brand-primary,#4a6bff);}
.rc-track i.ok{background:var(--dsw-alias-state-success-primary,#2ea043);}
.rc-track i.low{background:var(--dsw-alias-state-error-primary,#e5484d);}
.rc-note{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:12.5px;background:var(--dsw-alias-bg-layer-2,#fafafa);overflow-wrap:anywhere;}
.rc-miss{border-radius:8px;padding:8px 10px;margin-bottom:6px;font-size:12.5px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 8%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 20%,transparent);display:flex;align-items:flex-start;gap:10px;}
.rc-miss span{min-width:0;overflow-wrap:anywhere;}
.rc-miss .sim{margin-left:auto;color:var(--dsw-alias-label-secondary,#888);font-size:11.5px;white-space:nowrap;}
.rc-diff{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.rc-pane{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-1,#fff);}
.rc-pane .ph{padding:6px 10px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);border-bottom:1px solid var(--dsw-alias-border-l1,#eee);background:var(--dsw-alias-bg-layer-2,#fafafa);}
.rc-pane .bx{padding:10px;max-height:240px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.85;font-size:12.5px;}
.rc-del{color:var(--dsw-alias-state-error-primary,#e5484d);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 14%,transparent);border-radius:3px;text-decoration:line-through;}
.rc-ins{color:var(--dsw-alias-state-success-primary,#2ea043);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2ea043) 14%,transparent);border-radius:3px;}
.rc-tablewrap{width:100%;overflow-x:auto;}
.rc-table{width:100%;border-collapse:collapse;font-size:12.5px;}
.rc-table th{text-align:left;font-weight:500;font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1,#e8e8e8);}
.rc-table td{padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1,#f0f0f0);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rc-setting{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:12px 14px;margin-bottom:10px;}
.rc-setting b{display:block;font-size:13px;font-weight:600;margin-bottom:2px;overflow-wrap:anywhere;}
.rc-setting .h{font-size:11.5px;color:var(--dsw-alias-label-secondary,#888);margin-bottom:8px;overflow-wrap:anywhere;}
.rc-check{display:inline-flex;align-items:flex-start;gap:6px;font-size:12.5px;line-height:1.5;}
.rc-err{margin-bottom:12px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary,#e5484d) 26%,transparent);color:var(--dsw-alias-state-error-primary,#b42318);font-size:12.5px;}
.rc-ok{margin-bottom:12px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2ea043) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary,#2ea043) 26%,transparent);color:var(--dsw-alias-state-success-primary,#1a7f37);font-size:12.5px;}
.rc-formula{border:1px solid var(--dsw-alias-border-l1,#e8e8e8);border-radius:10px;padding:18px 20px;background:var(--dsw-alias-bg-layer-1,#fff);overflow-wrap:anywhere;line-height:1.75;font-size:13.5px;overflow-x:auto;}
.rc-formula>:first-child{margin-top:0;}
.rc-formula>:last-child{margin-bottom:0;}
.rc-formula h1,.rc-formula h2,.rc-formula h3,.rc-formula h4{margin:1em 0 .45em;line-height:1.35;font-weight:600;}
.rc-formula h1{font-size:20px;}
.rc-formula h2{font-size:17px;}
.rc-formula h3{font-size:15px;}
.rc-formula p{margin:.55em 0;}
.rc-formula ul,.rc-formula ol{margin:.5em 0;padding-left:1.6em;}
.rc-formula li{margin:.22em 0;}
.rc-formula blockquote{margin:.7em 0;padding:2px 0 2px 12px;border-left:3px solid var(--dsw-alias-border-l2,#ddd);color:var(--dsw-alias-label-secondary,#777);}
.rc-formula code{padding:1px 5px;border-radius:5px;background:var(--dsw-alias-bg-layer-2,#f4f4f4);font-size:12px;}
.rc-formula pre{padding:10px 12px;border-radius:8px;background:var(--dsw-alias-bg-layer-2,#f4f4f4);overflow:auto;line-height:1.6;}
.rc-formula pre code{padding:0;background:transparent;}
.rc-formula table{border-collapse:collapse;margin:.8em 0;font-size:12.5px;}
.rc-formula th,.rc-formula td{border:1px solid var(--dsw-alias-border-l1,#e0e0e0);padding:5px 10px;text-align:left;}
.rc-formula a{color:var(--dsw-alias-brand-primary,#3b6fe0);text-decoration:underline;}
.rc-formula img{max-width:100%;}
.rc-formula .katex-display{margin:.85em 0;padding:2px 0;overflow-x:auto;overflow-y:hidden;}
.rc-math-block{overflow-x:auto;margin:.6em 0;}
.rc-tex-fallback{color:var(--dsw-alias-state-error-primary,#e5484d);white-space:pre-wrap;}
.rc-formula-preview{min-height:56px;background:var(--dsw-alias-bg-layer-1,#fff);}
.rc-navicon{position:relative;display:inline-flex;align-items:center;justify-content:center;color:currentColor;}
.rc-count{position:absolute;top:-6px;right:-6px;min-width:14px;height:14px;padding:0 3px;border-radius:7px;background:var(--dsw-alias-state-error-primary,#e5484d);color:var(--dsw-alias-bg-base,#fff);font-size:9.5px;font-weight:600;line-height:1;display:inline-flex;align-items:center;justify-content:center;font-variant-numeric:tabular-nums;box-shadow:0 0 0 1.5px var(--dsw-alias-bg-layer-1,#fff);}
.rc-dot{position:absolute;right:0;bottom:0;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-error-primary,#e5484d);}
@media (max-width:760px){.rc-page .rc-wrap{padding:20px 16px 40px}.rc-grid{grid-template-columns:1fr 1fr}.rc-diff{grid-template-columns:1fr}.rc-metrics{grid-template-columns:1fr}.rc-analytics-grid{grid-template-columns:1fr}}
` + KATEX_CSS;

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
      if (!res.ok) throw new Error(errorText(data && data.error) || ('HTTP ' + res.status));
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

    /* Placeholder hint: first 12 non-space characters, but keep the original
     * spacing so English texts are not glued together ("If you can keep…"). */
    function hintOf(content) {
      const src = String(content || '').trim();
      let seen = 0;
      let end = 0;
      for (const ch of src) {
        if (!/\s/.test(ch)) seen += 1;
        end += ch.length;
        if (seen >= 12) break;
      }
      const more = seen >= 12 && Array.from(src.replace(/\s+/g, '')).length > 12;
      if (!more) return tr('yourText') + '…';
      return src.slice(0, end).replace(/\s+/g, ' ').trim() + '…';
    }

    function scoreColor(score) {
      if (score >= 90) return 'var(--dsw-alias-state-success-primary,#2ea043)';
      if (score >= 70) return 'var(--dsw-alias-state-warn-primary,#b26b00)';
      return 'var(--dsw-alias-state-error-primary,#e5484d)';
    }

    function gradeText(score) {
      if (score >= 99) return tr('gradePerfect');
      if (score >= 95) return tr('gradeStrong');
      if (score >= 85) return tr('gradeGood');
      if (score >= 70) return tr('gradePass');
      if (score >= 55) return tr('gradeVague');
      return tr('gradeBlank');
    }

    function isFormula(a) {
      return !!a && a.mode === 'formula';
    }

    /* Metadata line under an article title in Today and Library. Formula
     * articles are self-marked, so they never show a percentage score. */
    function formulaRatingText(rating) {
      if (rating === 'fuzzy') return tr('ratingFuzzy');
      if (rating === 'unknown') return tr('ratingUnknown');
      return tr('skipped');
    }

    function articleMeta(a) {
      const formula = isFormula(a);
      const selfRated = !formula && a.lastReviewAt && (a.lastRating === 'fuzzy' || a.lastRating === 'unknown');
      const last = formula
        ? (a.lastReviewAt ? formulaRatingText(a.lastRating) : tr('never'))
        : (selfRated ? formulaRatingText(a.lastRating) : (a.lastScore == null ? tr('never') : a.lastScore + '%'));
      return (formula ? tr('modeFormula') + ' · ' : '')
        + tr('stage') + ' ' + (a.stage + 1)
        + (formula ? '' : ' · ' + a.chars + ' ' + tr('chars'))
        + ' · ' + tr('last') + ' ' + last;
    }

    function FormulaView(props) {
      return h('div', {
        className: 'rc-formula' + (props && props.className ? ' ' + props.className : ''),
        dangerouslySetInnerHTML: { __html: renderMarkdownMath(props && props.source) }
      });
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
      useRuntimeSignal();
      const [tab, setTab] = useState('today');
      const [data, setData] = useState(null);
      const [err, setErr] = useState('');
      const [notice, setNotice] = useState('');
      const [practice, setPractice] = useState(null);
      const [report, setReport] = useState(null);
      const [queue, setQueue] = useState(null);
      const [roundSummary, setRoundSummary] = useState(null);
      const [confirmSkip, setConfirmSkip] = useState(false);
      const [text, setText] = useState('');
      const [startedAt, setStartedAt] = useState(0);
      const [now, setNow] = useState(Date.now());
      const [seedBusy, setSeedBusy] = useState(false);
      const [sending, setSending] = useState(false);
      const [draftSavedAt, setDraftSavedAt] = useState(null);
      const areaRef = useRef(null);
      const draftRef = useRef(null);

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

      draftRef.current = { practice, text, startedAt };

      useEffect(() => {
        if (!practice || practice.mode === 'formula' || !practice.draftDecided || sending) return undefined;
        const timer = setTimeout(() => {
          if (!text.trim()) {
            api('draft', { articleId: practice.id, text: '', elapsedSec: 0 })
              .then(() => setDraftSavedAt(null))
              .catch(() => {});
            return;
          }
          api('draft', {
            articleId: practice.id,
            text,
            elapsedSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000))
          }).then((r) => {
            if (r && r.draft && r.draft.savedAt) setDraftSavedAt(r.draft.savedAt);
          }).catch(() => {});
        }, 600);
        return () => clearTimeout(timer);
      }, [practice, text, startedAt, sending]);

      useEffect(() => {
        const flush = () => {
          const current = draftRef.current;
          const p = current && current.practice;
          if (!p || p.mode === 'formula' || !p.draftDecided || !current.text || !current.text.trim()) return;
          try {
            const payload = JSON.stringify({
              articleId: p.id,
              text: current.text,
              elapsedSec: Math.max(0, Math.round((Date.now() - current.startedAt) / 1000))
            });
            fetch('/recite/api/draft', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: payload,
              keepalive: true
            }).catch(() => {});
          } catch { /* best-effort page exit save */ }
        };
        const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
        window.addEventListener('pagehide', flush);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
          window.removeEventListener('pagehide', flush);
          document.removeEventListener('visibilitychange', onVisibility);
        };
      }, []);

      const cancelPractice = () => {
        if (practice && practice.mode !== 'formula' && practice.draftDecided && text.trim()) {
          api('draft', {
            articleId: practice.id,
            text,
            elapsedSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000))
          }).catch(() => {});
        }
        setPractice(null);
        setReport(null);
        setQueue(null);
        setText('');
        setConfirmSkip(false);
        setErr('');
      };

      const startRecall = async (id, opts) => {
        if (!(opts && opts.keepQueue)) {
          setQueue(null);
          setRoundSummary(null);
        }
        try {
          const d = await api('article?id=' + encodeURIComponent(id));
          const draft = d.draft && typeof d.draft.text === 'string' && d.draft.text.trim() ? d.draft : null;
          setReport(null);
          setPractice({
            id: d.article.id,
            title: d.article.title,
            meta: d.article,
            content: d.content,
            mode: d.article.mode === 'formula' ? 'formula' : 'text',
            draft,
            draftStale: !!d.draftStale,
            draftDecided: !draft
          });
          setText('');
          setConfirmSkip(false);
          setNotice('');
          setDraftSavedAt(null);
          setStartedAt(Date.now());
          setNow(Date.now());
          setTimeout(() => { if (!draft && areaRef.current) areaRef.current.focus(); }, 40);
        } catch (e) {
          setErr(String(e.message || e));
        }
      };

      const resumeDraft = () => {
        const p = practice;
        if (!p || !p.draft) return;
        const elapsed = Math.max(0, Number(p.draft.elapsedSec) || 0);
        setText(p.draft.text);
        setStartedAt(Date.now() - elapsed * 1000);
        setNow(Date.now());
        setDraftSavedAt(p.draft.savedAt || null);
        setPractice({ ...p, draft: null, draftStale: false, draftDecided: true });
        setErr('');
        setTimeout(() => areaRef.current && areaRef.current.focus(), 40);
      };

      const restartDraft = () => {
        const p = practice;
        if (!p) return;
        api('draft', { articleId: p.id, text: '', elapsedSec: 0 }).catch(() => {});
        setText('');
        setStartedAt(Date.now());
        setNow(Date.now());
        setDraftSavedAt(null);
        setPractice({ ...p, draft: null, draftStale: false, draftDecided: true });
        setErr('');
        setTimeout(() => areaRef.current && areaRef.current.focus(), 40);
      };

      const finishRound = (total) => {
        setPractice(null);
        setReport(null);
        setText('');
        setConfirmSkip(false);
        setErr('');
        setNotice('');
        setQueue(null);
        setRoundSummary({ total });
      };

      const nextInQueue = async () => {
        if (!queue) return;
        const nextIndex = queue.index + 1;
        if (nextIndex >= queue.ids.length) {
          finishRound(queue.ids.length);
          return;
        }
        setQueue({ ...queue, index: nextIndex });
        await startRecall(queue.ids[nextIndex], { keepQueue: true });
      };

      const startRound = async () => {
        const ids = ((data && data.due) || []).map((a) => a.id);
        if (!ids.length) return;
        setRoundSummary(null);
        setQueue({ ids, index: 0 });
        await startRecall(ids[0], { keepQueue: true });
      };

      const seedSamples = async () => {
        if (seedBusy) return;
        setSeedBusy(true);
        try {
          const r = await api('seed-samples', {});
          setNotice(tr('samplesLoaded', { n: r.added }));
          setErr('');
          await load();
        } catch (e) {
          const message = String(e.message || e);
          if (message === tr('errLibraryNotEmpty') || message === 'Library is not empty') {
            setNotice(tr('samplesConflict'));
            setErr('');
            await load();
          } else {
            setErr(message);
          }
        } finally {
          setSeedBusy(false);
        }
      };

      const submit = async () => {
        if (!text.trim()) { setErr(tr('needText')); return; }
        if (sending || !practice) return;
        setSending(true);
        try {
          const d = await api('check', {
            id: practice.id,
            text,
            durationSec: Math.round((Date.now() - startedAt) / 1000)
          });
          setReport(d);
          setPractice(null);
          setDraftSavedAt(null);
          setErr('');
          setSending(false);
          load();
        } catch (e) {
          setErr(String(e.message || e));
          setSending(false);
        }
      };

      const skip = async (rating) => {
        if (sending || !practice) return;
        setSending(true);
        try {
          const payload = {
            id: practice.id,
            durationSec: Math.round((Date.now() - startedAt) / 1000)
          };
          if (rating) payload.rating = rating;
          const r = await api('skip', payload);
          setPractice(null);
          setText('');
          setConfirmSkip(false);
          setErr('');
          setDraftSavedAt(null);
          load();
          if (queue) {
            if (queue.index + 1 >= queue.ids.length) finishRound(queue.ids.length);
            else await nextInQueue();
            setSending(false);
            return;
          }
          const note = r.rating === 'fuzzy'
            ? tr('fuzzyNote')
            : r.rating === 'unknown' ? tr('unknownNote') : tr('skippedNote');
          setNotice(note + ' · ' + tr('nextReview') + ' ' + dueText(r.schedule.dueAt));
          setSending(false);
        } catch (e) {
          setErr(String(e.message || e));
          setSending(false);
        }
      };

      let body;
      if (practice && practice.mode === 'formula') {
        body = h('div', null,
          h('div', { className: 'rc-practice-head' },
            h('button', { className: 'rc-iconbtn', title: tr('done'), onClick: cancelPractice }, '←'),
            h('b', null, practice.title),
            queue ? h('span', { className: 'rc-muted' }, tr('queuePosition', { i: queue.index + 1, n: queue.ids.length })) : null,
            h('span', { className: 'rc-timer' }, tr('elapsed') + ' ' + fmtClock((now - startedAt) / 1000))),
          h('div', { className: 'rc-muted', style: { marginBottom: '8px' } }, tr('formulaHint')),
          h('div', { className: 'rc-h' }, h('span', null, tr('original')), h('span', { className: 'ln' })),
          h(FormulaView, { source: practice.content }),
          h('div', { className: 'rc-foot' },
            h('button', { className: 'rc-btn ghost', type: 'button', onClick: cancelPractice }, tr('cancel')),
            h('span', { className: 'rc-grow' }),
            h('button', { className: 'rc-btn', type: 'button', disabled: sending, onClick: () => skip('unknown') }, tr('ratingUnknown')),
            h('button', { className: 'rc-btn', type: 'button', disabled: sending, onClick: () => skip('fuzzy') }, tr('ratingFuzzy')),
            h('button', { className: 'rc-btn primary', type: 'button', disabled: sending, onClick: () => skip('known') }, tr('skip'))));
      } else if (practice) {
        const placeholder = hintOf(practice.content);
        const textHead = h('div', { className: 'rc-practice-head' },
          h('button', { className: 'rc-iconbtn', title: tr('done'), onClick: cancelPractice }, '←'),
          h('b', null, practice.title),
          queue ? h('span', { className: 'rc-muted' }, tr('queuePosition', { i: queue.index + 1, n: queue.ids.length })) : null,
          h('span', { className: 'rc-timer' }, tr('elapsed') + ' ' + fmtClock((now - startedAt) / 1000)));
        if (practice.draft && !practice.draftDecided) {
          body = h('div', null, textHead,
            h('div', { className: 'rc-draft-prompt' },
              h('b', null, tr('draftFound')),
              h('div', { className: 'rc-muted', style: { marginTop: '4px' } },
                tr('draftSaved', { time: fmtDate(practice.draft.savedAt) })
                + ' · ' + fmtClock(practice.draft.elapsedSec)
                + ' · ' + Array.from(String(practice.draft.text).replace(/\s+/g, '')).length + ' ' + tr('chars')),
              practice.draftStale
                ? h('div', { className: 'rc-note', style: { marginTop: '10px' } }, tr('draftStaleWarn'))
                : null,
              h('div', { className: 'rc-row', style: { marginTop: '12px' } },
                h('button', { className: 'rc-btn primary', type: 'button', onClick: resumeDraft }, tr('draftContinue')),
                h('button', { className: 'rc-btn', type: 'button', onClick: restartDraft }, tr('draftRestart')),
                h('button', { className: 'rc-btn ghost', type: 'button', onClick: cancelPractice }, tr('cancel')))));
        } else {
          body = h('div', null, textHead,
            h('div', { className: 'rc-muted', style: { marginBottom: '8px' } }, tr('practiceHint')),
            h('textarea', {
              className: 'rc-textarea rc-write',
              ref: areaRef,
              value: text,
              placeholder,
              onChange: (e) => setText(e.target.value),
              onKeyDown: (e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  submit();
                }
              }
            }),
            h('div', { className: 'rc-foot' },
              h('span', null, tr('written') + ' ' + Array.from(text.replace(/\s+/g, '')).length + ' ' + tr('chars')),
              draftSavedAt ? h('span', { className: 'rc-muted' }, tr('draftSaved', { time: fmtDate(draftSavedAt) })) : null,
              h('span', { className: 'rc-grow' }),
              confirmSkip
                ? h(React.Fragment, null,
                  h('span', { className: 'rc-muted' }, tr('skipAsk')),
                  h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmSkip(false) }, tr('cancel')),
                  h('button', { className: 'rc-btn primary', type: 'button', disabled: sending, onClick: () => skip() }, tr('skipConfirmBtn')))
                : h(React.Fragment, null,
                  h('button', { className: 'rc-btn ghost', type: 'button', onClick: cancelPractice }, tr('cancel')),
                  h('button', { className: 'rc-btn', type: 'button', disabled: sending, onClick: () => skip('fuzzy') }, tr('ratingFuzzy')),
                  h('button', { className: 'rc-btn', type: 'button', disabled: sending, onClick: () => setConfirmSkip(true) }, tr('skip')),
                  h('button', { className: 'rc-btn primary', type: 'button', title: 'Ctrl+Enter', disabled: sending || !text.trim(), onClick: submit }, tr('submit')))));
        }
      } else if (report) {
        const miss = report.missingClauses || [];
        body = h('div', null,
          h('div', { className: 'rc-score' },
            h('div', { className: 'num', style: { color: scoreColor(report.score) } }, String(report.score), h('i', null, '%')),
            h('div', { className: 'meta' },
              h('b', { style: { color: scoreColor(report.score) } }, gradeText(report.score)),
              h('span', null, (report.article ? report.article.title : '') + ' · ' + report.counts.origLen + ' / ' + report.counts.typedLen + ' ' + tr('chars') + ' · ' + fmtClock(report.elapsedSec) + (queue ? ' · ' + tr('queuePosition', { i: queue.index + 1, n: queue.ids.length }) : ''))),
            queue ? null : h('button', { className: 'rc-btn', type: 'button', onClick: () => setReport(null) }, tr('done'))),
          h('div', { className: 'rc-metrics' },
            metric(tr('metricChar'), report.metrics.charF1),
            metric(tr('metricWord'), report.metrics.wordF1),
            metric(tr('metricSentence'), report.metrics.sentRecall),
            metric(tr('metricClause'), report.metrics.clauseRecall)),
          h('div', { className: 'rc-note' },
            h('b', null, tr('nextReview') + tr('colon')),
            dueText(report.schedule.dueAt) + ' (' + nextActionText(report.schedule) + ')'),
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
            queue
              ? h(React.Fragment, null,
                h('button', { className: 'rc-btn ghost', type: 'button', onClick: cancelPractice }, tr('cancel')),
                queue.index + 1 < queue.ids.length
                  ? h('button', { className: 'rc-btn primary', type: 'button', onClick: nextInQueue }, tr('nextArticle'))
                  : h('button', { className: 'rc-btn primary', type: 'button', onClick: () => finishRound(queue.ids.length) }, tr('finishRound')))
              : h(React.Fragment, null,
                h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setReport(null) }, tr('done')),
                h('button', { className: 'rc-btn primary', type: 'button', onClick: () => startRecall(report.article.id) }, tr('again')))));
      } else if (tab === 'today') {
        body = !data
          ? h('div', { className: 'rc-muted' }, err ? tr('loadFailed') + tr('colon') + err : tr('loading'))
          : renderToday(data, startRecall, seedSamples, () => setTab('library'), seedBusy, startRound, roundSummary);
      } else if (tab === 'library') {
        body = h(Library, { data, onChanged: load, onStart: startRecall, onSeed: seedSamples, seedBusy, onNotice: setNotice });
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
                onClick: () => { setTab(id); cancelPractice(); setRoundSummary(null); setNotice(''); }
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
      const rung = schedule.stage + 1;
      if (schedule.action === 'up') return tr('actionUp', { n: rung });
      if (schedule.action === 'stay') return tr('actionStay', { n: rung });
      if (schedule.action === 'shrink') return tr('actionShrink', { n: rung });
      return tr('actionReset');
    }

    function renderToday(data, startRecall, seedSamples, goLibrary, seedBusy, startRound, roundSummary) {
      const due = data.due || [];
      const upcoming = (data.articles || []).filter((a) => new Date(a.dueAt).getTime() > Date.now());
      const total = (data.articles || []).length;
      const stats = data.stats || {};
      const todayDone = stats.today || 0;
      return h('div', null,
        roundSummary && roundSummary.total
          ? h('div', { className: 'rc-ok' }, tr('roundDone', { n: roundSummary.total }))
          : null,
        h('div', { className: 'rc-grid' },
          tile(stats.due != null ? stats.due : due.length, tr('statDue')),
          tile(todayDone, tr('statToday')),
          tile(stats.avg == null ? '—' : stats.avg + '%', tr('statAvg'))),
        h('div', { className: 'rc-h' },
          h('span', null, tr('dueNow')),
          h('span', { className: 'n' }, due.length),
          h('span', { className: 'ln' }),
          due.length
            ? h('button', { className: 'rc-btn primary rc-round-start', type: 'button', onClick: startRound }, tr('startRound'))
            : null),
        due.length
          ? due.slice(0, 50).map((a) => h('div', { className: 'rc-item over', key: a.id },
            h('div', { className: 'main' },
              h('b', null, a.title),
              h('span', null, articleMeta(a))),
            h('span', { className: 'rc-pill bad' }, dueText(a.dueAt)),
            h('button', { className: 'rc-btn primary', type: 'button', onClick: () => startRecall(a.id) }, isFormula(a) ? tr('formulaStart') : tr('start'))))
           : (total === 0
             ? h('div', { className: 'rc-empty' },
               h('div', null, tr('libEmpty')),
               h('div', { style: { marginTop: '12px', display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' } },
                 h('button', { className: 'rc-btn primary', type: 'button', disabled: seedBusy, onClick: seedSamples }, tr('loadSamples')),
                 h('button', { className: 'rc-btn', type: 'button', onClick: goLibrary }, tr('libAddFirst'))))
             : h('div', { className: 'rc-empty' }, tr('dueEmpty'))),
        due.length > 50
          ? h('div', { className: 'rc-muted', style: { marginTop: '6px' } }, tr('moreDue', { n: due.length - 50 }))
          : null,
        upcoming.length
          ? h('div', null,
            h('div', { className: 'rc-h', style: { marginTop: '24px' } }, h('span', null, tr('upcoming')), h('span', { className: 'ln' })),
            upcoming.slice(0, 30).map((a) => h('div', { className: 'rc-item', key: a.id },
              h('div', { className: 'main' },
                h('b', null, a.title),
                h('span', null, articleMeta(a))),
              h('span', { className: 'rc-pill' }, dueText(a.dueAt)),
              h('button', { className: 'rc-btn', type: 'button', onClick: () => startRecall(a.id) }, isFormula(a) ? tr('formulaStart') : tr('recall')))),
            upcoming.length > 30
              ? h('div', { className: 'rc-muted', style: { marginTop: '6px' } }, tr('moreUpcoming', { n: upcoming.length - 30 }))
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
      const [editingId, setEditingId] = useState(null);
      const [err, setErr] = useState('');
      const [info, setInfo] = useState('');
      const [preview, setPreview] = useState(null);
      const [loadingRev, setLoadingRev] = useState(null);
      const [confirmId, setConfirmId] = useState(null);
      const [filterType, setFilterType] = useState('');
      const [filterTag, setFilterTag] = useState('');
      const [filterStatus, setFilterStatus] = useState('');
      const [sort, setSort] = useState('due');
      const [view, setView] = useState('active');
      const [selected, setSelected] = useState([]);
      const [batchTags, setBatchTags] = useState('');
      const [batchBusy, setBatchBusy] = useState(false);
      const [batchMsg, setBatchMsg] = useState('');
      const [confirmTrash, setConfirmTrash] = useState(false);
      const [confirmBatchPurge, setConfirmBatchPurge] = useState(false);
      const formRef = useRef(null);
      const articles = (props.data && props.data.articles) || [];
      const trash = (props.data && props.data.trash) || [];
      const allTags = Array.from(new Set(articles.flatMap((a) => a.tags || []))).sort((a, b) => a.localeCompare(b));
      const query = q.trim().toLowerCase();
      const matchesText = (a) => !query || (a.title + ' ' + a.preview + ' ' + (a.tags || []).join(' ')).toLowerCase().includes(query);
      const nowMs = Date.now();
      const filtered = articles.filter((a) => {
        if (filterType && a.mode !== filterType) return false;
        if (filterTag && !(a.tags || []).includes(filterTag)) return false;
        if (filterStatus === 'due' && new Date(a.dueAt).getTime() > nowMs) return false;
        if (filterStatus === 'upcoming' && new Date(a.dueAt).getTime() <= nowMs) return false;
        return matchesText(a);
      }).sort((a, b) => {
        if (sort === 'created') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        if (sort === 'title') return String(a.title).localeCompare(String(b.title));
        if (sort === 'score') {
          const sa = a.lastScore == null ? -1 : a.lastScore;
          const sb = b.lastScore == null ? -1 : b.lastScore;
          return sb - sa;
        }
        return new Date(a.dueAt) - new Date(b.dueAt);
      });
      const trashFiltered = trash.filter((a) => {
        if (filterType && a.mode !== filterType) return false;
        if (filterTag && !(a.tags || []).includes(filterTag)) return false;
        return matchesText(a);
      });
      const source = view === 'trash' ? trashFiltered : filtered;
      const selectedVisible = selected.filter((id) => source.some((a) => a.id === id));
      const allSelected = source.length > 0 && source.every((a) => selected.includes(a.id));
      const formKey = form ? (form.id || 'new') : '';

      // The edit button lives on every row, including rows far below the
      // fold, while the form renders above the list. Bring the form into
      // view whenever it opens (or switches to another article), otherwise
      // clicking Edit on a lower row looks like nothing happened.
      useEffect(() => {
        if (!formKey) return;
        const node = formRef.current;
        if (node && typeof node.scrollIntoView === 'function') {
          node.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, [formKey]);

      const closeForm = () => { setForm(null); setPreview(null); setInfo(''); setErr(''); };
      const beginAdd = () => { setForm({ mode: 'text', title: '', content: '', tags: '' }); setPreview(null); setInfo(''); setErr(''); };
      const beginEdit = async (a) => {
        if (editingId) return;
        setEditingId(a.id);
        setErr('');
        setInfo('');
        setPreview(null);
        try {
          const d = await api('article?id=' + encodeURIComponent(a.id));
          const mode = a.mode === 'formula' ? 'formula' : 'text';
          setForm({
            id: a.id,
            mode,
            title: a.title,
            content: d.content,
            tags: (a.tags || []).join(', '),
            origMode: mode,
            origContent: d.content,
            revisions: Array.isArray(d.revisions) ? d.revisions : [],
            resetProgress: false
          });
        } catch (e) { setErr(String(e.message || e)); }
        finally { setEditingId(null); }
      };

      const dirty = !!(form && form.id)
        && (form.content !== form.origContent || (form.mode || 'text') !== form.origMode);

      const loadRevision = async (rev, restore) => {
        if (!form || !form.id || loadingRev) return;
        if (!restore && preview && preview.id === rev.id) { setPreview(null); return; }
        setLoadingRev(rev.id);
        setErr('');
        try {
          const d = await api('revision?articleId=' + encodeURIComponent(form.id) + '&revisionId=' + encodeURIComponent(rev.id));
          if (restore) {
            setForm({ ...form, mode: d.revision.mode === 'formula' ? 'formula' : 'text', content: d.revision.content, resetProgress: false });
            setPreview(null);
            setInfo(tr('revisionLoaded'));
          } else {
            setPreview(d.revision);
            setInfo('');
          }
        } catch (e) {
          setErr(String(e.message || e));
        } finally {
          setLoadingRev(null);
        }
      };

      const save = async () => {
        if (!form || !form.title.trim() || !form.content.trim()) return;
        setForm({ ...form, busy: true });
        try {
          if (form.id) {
            const reset = dirty && !!form.resetProgress;
            await api('update', {
              id: form.id,
              mode: form.mode || 'text',
              title: form.title,
              content: form.content,
              tags: form.tags,
              resetProgress: reset
            });
            if (props.onNotice) props.onNotice(reset ? tr('progressReset') : '');
          } else {
            await api('add', { title: form.title, content: form.content, mode: form.mode || 'text', tags: form.tags.split(/[,，]/).map((s) => s.trim()).filter(Boolean) });
          }
          closeForm();
          props.onChanged();
        } catch (e) {
          setErr(String(e.message || e));
          setForm({ ...form, busy: false });
        }
      };

      const remove = async (a) => {
        try {
          await api('remove', { id: a.id });
          setConfirmId(null);
          setSelected((prev) => prev.filter((id) => id !== a.id));
          props.onChanged();
        } catch (e) { setErr(String(e.message || e)); }
      };

      const switchView = (next) => {
        setView(next);
        setSelected([]);
        setConfirmId(null);
        setConfirmTrash(false);
        setConfirmBatchPurge(false);
        setBatchMsg('');
        setErr('');
      };
      const toggleSelect = (id) => {
        setConfirmBatchPurge(false);
        setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
      };
      const toggleAll = () => {
        setConfirmBatchPurge(false);
        if (allSelected) {
          setSelected((prev) => prev.filter((id) => !source.some((a) => a.id === id)));
        } else {
          setSelected((prev) => Array.from(new Set([...prev, ...source.map((a) => a.id)])));
        }
      };
      const restore = async (a) => {
        try {
          await api('restore', { id: a.id });
          setSelected((prev) => prev.filter((id) => id !== a.id));
          setErr('');
          props.onChanged();
        } catch (e) { setErr(String(e.message || e)); }
      };
      const purge = async (a) => {
        try {
          await api('purge', { id: a.id });
          setConfirmId(null);
          setSelected((prev) => prev.filter((id) => id !== a.id));
          props.onChanged();
        } catch (e) { setErr(String(e.message || e)); }
      };
      const purgeTrash = async () => {
        if (batchBusy) return;
        setBatchBusy(true);
        try {
          await api('purge-trash', {});
          setConfirmTrash(false);
          setSelected([]);
          setErr('');
          props.onChanged();
        } catch (e) { setErr(String(e.message || e)); }
        finally { setBatchBusy(false); }
      };
      const batchAction = async (action, extra) => {
        if (batchBusy || !selectedVisible.length) return;
        setBatchBusy(true);
        setBatchMsg('');
        setErr('');
        try {
          const r = await api('batch', { action, ids: selectedVisible, ...(extra || {}) });
          setSelected([]);
          setConfirmBatchPurge(false);
          if (action === 'tag') setBatchTags('');
          setBatchMsg(tr('batchDone', { n: r.changed }));
          props.onChanged();
        } catch (e) { setErr(String(e.message || e)); }
        finally { setBatchBusy(false); }
      };
      const batchTag = async (isRemove) => {
        const tags = batchTags.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        if (!tags.length) return;
        await batchAction('tag', isRemove ? { add: [], remove: tags } : { add: tags, remove: [] });
      };

      const filterBar = h('div', { className: 'rc-filters' },
        h('select', {
          className: 'rc-input rc-select', value: filterType, 'aria-label': tr('fMode'),
          onChange: (e) => setFilterType(e.target.value)
        },
        h('option', { value: '' }, tr('allTypes')),
        h('option', { value: 'text' }, tr('modeText')),
        h('option', { value: 'formula' }, tr('modeFormula'))),
        h('select', {
          className: 'rc-input rc-select', value: filterTag, 'aria-label': tr('fTags'),
          onChange: (e) => setFilterTag(e.target.value)
        },
        h('option', { value: '' }, tr('allTags')),
        allTags.map((tag) => h('option', { value: tag, key: tag }, tag))),
        h('select', {
          className: 'rc-input rc-select', value: filterStatus, 'aria-label': tr('allStatus'),
          onChange: (e) => setFilterStatus(e.target.value)
        },
        h('option', { value: '' }, tr('allStatus')),
        h('option', { value: 'due' }, tr('statusDue')),
        h('option', { value: 'upcoming' }, tr('statusUpcoming'))),
        h('select', {
          className: 'rc-input rc-select', value: sort, 'aria-label': tr('sortBy'),
          onChange: (e) => setSort(e.target.value)
        },
        h('option', { value: 'due' }, tr('sortBy') + ' · ' + tr('sortDue')),
        h('option', { value: 'created' }, tr('sortBy') + ' · ' + tr('sortCreated')),
        h('option', { value: 'score' }, tr('sortBy') + ' · ' + tr('sortScore')),
        h('option', { value: 'title' }, tr('sortBy') + ' · ' + tr('sortTitle'))),
        h('span', { className: 'rc-grow' }),
        h('button', {
          className: 'rc-btn' + (view === 'active' ? ' primary' : ''), type: 'button',
          onClick: () => switchView('active')
        }, tr('tabLibrary')),
        h('button', {
          className: 'rc-btn' + (view === 'trash' ? ' primary' : ''), type: 'button',
          onClick: () => switchView('trash')
        }, tr('recycleBin') + (trash.length ? ' (' + trash.length + ')' : '')));

      const selectBar = h('div', { className: 'rc-selectbar' },
        h('label', { className: 'rc-check' },
          h('input', { type: 'checkbox', checked: allSelected, onChange: toggleAll }),
          h('span', null, tr('selectAll'))));

      const batchBar = view === 'active'
        ? h('div', { className: 'rc-batch' },
          h('span', { className: 'rc-muted' }, tr('batchSelected', { n: selectedVisible.length })),
          h('input', {
            className: 'rc-input rc-batch-input', placeholder: tr('fTags'), value: batchTags,
            onChange: (e) => setBatchTags(e.target.value)
          }),
          h('button', { className: 'rc-btn', type: 'button', disabled: batchBusy, onClick: () => batchTag(false) }, tr('batchAddTag')),
          h('button', { className: 'rc-btn', type: 'button', disabled: batchBusy, onClick: () => batchTag(true) }, tr('batchRemoveTag')),
          h('button', { className: 'rc-btn danger', type: 'button', disabled: batchBusy, onClick: () => batchAction('trash') }, tr('batchTrash')),
          h('button', { className: 'rc-btn ghost', type: 'button', disabled: batchBusy, onClick: () => setSelected([]) }, tr('cancel')))
        : h('div', { className: 'rc-batch' },
          h('span', { className: 'rc-muted' }, tr('batchSelected', { n: selectedVisible.length })),
          h('button', { className: 'rc-btn', type: 'button', disabled: batchBusy, onClick: () => batchAction('restore') }, tr('restore')),
          confirmBatchPurge
            ? h(React.Fragment, null,
              h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmBatchPurge(false) }, tr('cancel')),
              h('button', { className: 'rc-btn danger', type: 'button', disabled: batchBusy, onClick: () => batchAction('purge') }, tr('purgeConfirm')))
            : h(React.Fragment, null,
              h('button', { className: 'rc-btn danger', type: 'button', disabled: batchBusy, onClick: () => setConfirmBatchPurge(true) }, tr('purge')),
              h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setSelected([]) }, tr('cancel'))));

      let content;
      if (view === 'trash') {
        content = h(React.Fragment, null,
          h('div', { className: 'rc-row', style: { marginBottom: '10px' } },
            confirmTrash
              ? h(React.Fragment, null,
                h('span', { className: 'rc-muted' }, tr('emptyTrashAsk')),
                h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmTrash(false) }, tr('cancel')),
                h('button', { className: 'rc-btn danger', type: 'button', disabled: batchBusy, onClick: purgeTrash }, tr('purgeConfirm')))
              : h('button', {
                className: 'rc-btn danger', type: 'button', disabled: !trash.length || batchBusy,
                onClick: () => setConfirmTrash(true)
              }, tr('emptyTrash'))),
          trashFiltered.length
            ? h(React.Fragment, null,
              selectedVisible.length ? batchBar : null,
              selectBar,
              trashFiltered.slice(0, 200).map((a) => h('div', { className: 'rc-item', key: a.id },
                h('label', { className: 'rc-check rc-item-check', title: a.title },
                  h('input', {
                    type: 'checkbox', checked: selected.includes(a.id), 'aria-label': a.title,
                    onChange: () => toggleSelect(a.id)
                  })),
                h('div', { className: 'main' },
                  h('b', null, a.title),
                  h('span', null, tr(isFormula(a) ? 'modeFormula' : 'modeText') + ' · ' + tr('delete') + ' ' + fmtDate(a.deletedAt))),
                h('span', { className: 'rc-pill' }, dueText(a.dueAt)),
                h('button', { className: 'rc-btn', type: 'button', onClick: () => restore(a) }, tr('restore')),
                confirmId === a.id
                  ? h(React.Fragment, null,
                    h('span', { className: 'rc-muted' }, tr('purgeAsk')),
                    h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmId(null) }, tr('cancel')),
                    h('button', { className: 'rc-btn danger', type: 'button', onClick: () => purge(a) }, tr('purgeConfirm')))
                  : h('button', { className: 'rc-btn danger', type: 'button', onClick: () => setConfirmId(a.id) }, tr('purge')))))
            : h('div', { className: 'rc-empty' }, tr('trashEmpty')));
      } else {
        content = h(React.Fragment, null,
          selectedVisible.length ? batchBar : null,
          filtered.length
            ? h(React.Fragment, null,
              selectBar,
              filtered.slice(0, 200).map((a) => h('div', { className: 'rc-item', key: a.id },
                h('label', { className: 'rc-check rc-item-check', title: a.title },
                  h('input', {
                    type: 'checkbox', checked: selected.includes(a.id), 'aria-label': a.title,
                    onChange: () => toggleSelect(a.id)
                  })),
                h('div', { className: 'main' },
                  h('b', null, a.title),
                  h('span', null, articleMeta(a))),
                h('span', { className: 'rc-pill' + (new Date(a.dueAt).getTime() <= Date.now() ? ' bad' : '') }, dueText(a.dueAt)),
                h('button', { className: 'rc-btn', type: 'button', onClick: () => props.onStart(a.id) }, isFormula(a) ? tr('formulaStart') : tr('recall')),
                h('button', { className: 'rc-btn ghost', type: 'button', disabled: editingId === a.id, onClick: () => beginEdit(a) }, editingId === a.id ? tr('loading') : tr('edit')),
                confirmId === a.id
                  ? h(React.Fragment, null,
                    h('span', { className: 'rc-muted' }, tr('deleteAsk')),
                    h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmId(null) }, tr('cancel')),
                    h('button', { className: 'rc-btn danger', type: 'button', onClick: () => remove(a) }, tr('deleteConfirm')))
                  : h('button', { className: 'rc-btn danger', type: 'button', onClick: () => setConfirmId(a.id) }, tr('delete')))))
            : (articles.length === 0
              ? h('div', { className: 'rc-empty' },
                h('div', null, tr('libEmpty')),
                h('div', { style: { marginTop: '12px', display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' } },
                  h('button', { className: 'rc-btn primary', type: 'button', disabled: props.seedBusy, onClick: () => props.onSeed && props.onSeed() }, tr('loadSamples')),
                  h('button', { className: 'rc-btn', type: 'button', onClick: beginAdd }, tr('libAddFirst'))))
              : h('div', { className: 'rc-empty' }, tr('noMatches'))),
          filtered.length > 200
            ? h('div', { className: 'rc-muted', style: { marginTop: '8px' } }, tr('libTrunc', { n: filtered.length }))
            : null);
      }

      return h('div', null,
        err ? h('div', { className: 'rc-err' }, err) : null,
        batchMsg ? h('div', { className: 'rc-ok' }, batchMsg) : null,
        h('div', { className: 'rc-row', style: { marginBottom: '12px' } },
          h('input', { className: 'rc-input', style: { flex: 1, minWidth: '200px' }, placeholder: tr('search'), value: q, onChange: (e) => setQ(e.target.value) }),
          h('button', { className: 'rc-btn primary', type: 'button', onClick: beginAdd }, '＋ ' + tr('addArticle'))),
        filterBar,
        form
          ? h('div', { className: 'rc-form', ref: formRef },
            info ? h('div', { className: 'rc-ok' }, info) : null,
            h('div', { className: 'rc-field' },
              h('label', null, tr('fMode')),
              h('div', { className: 'rc-row' },
                ['text', 'formula'].map((m) => h('button', {
                  key: m,
                  type: 'button',
                  className: 'rc-btn' + ((form.mode || 'text') === m ? ' primary' : ''),
                  onClick: () => setForm({ ...form, mode: m })
                }, tr(m === 'formula' ? 'modeFormula' : 'modeText'))))),
            h('div', { className: 'rc-field' },
              h('label', null, tr('fTitle')),
              h('input', { className: 'rc-input', value: form.title, onChange: (e) => setForm({ ...form, title: e.target.value }) })),
            h('div', { className: 'rc-field' },
              h('label', null, form.mode === 'formula' ? tr('fContentFormula') : tr('fContent')),
              h('textarea', { className: 'rc-textarea', style: { minHeight: '160px' }, placeholder: form.mode === 'formula' ? tr('formulaPlaceholder') : undefined, value: form.content, onChange: (e) => setForm({ ...form, content: e.target.value }) })),
            form.mode === 'formula' && form.content.trim()
              ? h('div', { className: 'rc-field' },
                h('label', null, tr('formulaPreview')),
                h(FormulaView, { source: form.content, className: 'rc-formula-preview' }))
              : null,
            form.id && dirty
              ? h('div', { className: 'rc-field rc-progress-choice' },
                h('label', null, tr('progressChoice')),
                h('div', { className: 'rc-row' },
                  h('button', {
                    className: 'rc-btn' + (!form.resetProgress ? ' primary' : ''),
                    type: 'button',
                    'aria-pressed': !form.resetProgress,
                    onClick: () => setForm({ ...form, resetProgress: false })
                  }, tr('keepProgress')),
                  h('button', {
                    className: 'rc-btn' + (form.resetProgress ? ' primary' : ''),
                    type: 'button',
                    'aria-pressed': !!form.resetProgress,
                    onClick: () => setForm({ ...form, resetProgress: true })
                  }, tr('resetProgress'))),
                h('div', { className: 'rc-muted', style: { marginTop: '6px' } }, tr('resetProgressHint')))
              : null,
            h('div', { className: 'rc-field' },
              h('label', null, tr('fTags')),
              h('input', { className: 'rc-input', value: form.tags, onChange: (e) => setForm({ ...form, tags: e.target.value }) })),
            form.id && form.revisions && form.revisions.length
              ? h('div', { className: 'rc-field rc-revisions' },
                h('label', null, tr('revisions') + ' (' + form.revisions.length + ')'),
                form.revisions.map((rev) => h('div', { className: 'rc-rev-item', key: rev.id },
                  h('span', { className: 'rc-rev-meta' },
                    fmtDate(rev.createdAt) + ' · ' + tr(rev.mode === 'formula' ? 'modeFormula' : 'modeText') + ' · ' + rev.chars + ' ' + tr('chars')),
                  h('span', { className: 'rc-grow' }),
                  h('button', {
                    className: 'rc-btn ghost', type: 'button', disabled: loadingRev === rev.id,
                    onClick: () => loadRevision(rev, false)
                  }, tr('viewRevision')),
                  h('button', {
                    className: 'rc-btn', type: 'button', disabled: loadingRev === rev.id,
                    onClick: () => loadRevision(rev, true)
                  }, tr('restoreRevision')))),
                preview
                  ? h('div', { className: 'rc-rev-preview' },
                    preview.mode === 'formula'
                      ? h(FormulaView, { source: preview.content })
                      : h('pre', { className: 'rc-rev-text' }, preview.content))
                  : null)
              : null,
            h('div', { className: 'rc-row' },
              h('button', { className: 'rc-btn primary', type: 'button', onClick: save, disabled: form.busy || !form.title.trim() || !form.content.trim() }, form.id ? tr('saveEdit') : tr('add')),
              h('button', { className: 'rc-btn ghost', type: 'button', onClick: closeForm }, tr('cancelAdd'))))
          : null,
        content);
    }

    /* ------------------------------------------------------------------ *
     * History
     * ------------------------------------------------------------------ */
    function Sparkline(props) {
      const values = props.values || [];
      if (values.length < 2) return null;
      const w = 96;
      const height = 28;
      const pad = 3;
      const points = values.map((v, i) => {
        const x = pad + (i * (w - pad * 2)) / (values.length - 1);
        const y = height - pad - (Math.max(0, Math.min(100, v)) / 100) * (height - pad * 2);
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
      return h('svg', {
        className: 'rc-spark', viewBox: '0 0 ' + w + ' ' + height,
        preserveAspectRatio: 'none', 'aria-hidden': true
      }, h('polyline', {
        points, fill: 'none', stroke: 'var(--dsw-alias-brand-primary,#4a6bff)',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round'
      }));
    }

    function History() {
      const [analytics, setAnalytics] = useState(null);
      const [rows, setRows] = useState(null);
      const [filters, setFilters] = useState({ articleId: '', mode: '', days: '' });
      const [loadingRows, setLoadingRows] = useState(false);

      useEffect(() => {
        let alive = true;
        api('analytics').then((d) => { if (alive) setAnalytics(d); }).catch(() => {
          if (alive) setAnalytics({
            overdue: 0, forecast: [],
            week: { days: [], total: 0, graded: 0, avg: null },
            articles: [], weakClauses: [], totals: {}
          });
        });
        return () => { alive = false; };
      }, []);

      useEffect(() => {
        let alive = true;
        setLoadingRows(true);
        const params = ['limit=120'];
        if (filters.articleId) params.push('articleId=' + encodeURIComponent(filters.articleId));
        if (filters.mode) params.push('mode=' + encodeURIComponent(filters.mode));
        if (filters.days) params.push('days=' + encodeURIComponent(filters.days));
        api('history?' + params.join('&')).then((d) => {
          if (alive) setRows(d.sessions || []);
        }).catch(() => {
          if (alive) setRows([]);
        }).finally(() => { if (alive) setLoadingRows(false); });
        return () => { alive = false; };
      }, [filters]);

      if (!analytics) return h('div', { className: 'rc-muted' }, tr('loading'));
      const a = analytics;
      const forecast = a.forecast || [];
      const weekDays = (a.week && a.week.days) || [];
      const maxForecast = Math.max(1, ...forecast.map((x) => x.count || 0));
      const maxWeek = Math.max(1, ...weekDays.map((x) => x.count || 0));
      const todayDue = forecast[0] ? forecast[0].count : 0;

      const bars = (items, valueOf, labelOf, max) => h('div', { className: 'rc-bars' },
        items.map((item, idx) => {
          const value = valueOf(item);
          return h('div', { className: 'rc-bar-col', key: item.date || idx, title: (item.date || '') + ' · ' + value },
            h('span', { className: 'rc-bar-n' }, value ? String(value) : ''),
            h('span', { className: 'rc-bar', style: { height: Math.max(3, Math.round((value / max) * 64)) + 'px' } }),
            h('span', { className: 'rc-bar-x' }, labelOf(item, idx)));
        }));

      const trendRow = (art) => {
        const trend = art.trend || [];
        const last = trend[trend.length - 1] || {};
        const graded = trend.filter((t) => t.score != null);
        const lastText = last.skipped || last.score == null ? formulaRatingText(last.rating) : last.score + '%';
        const pills = trend.slice(-6).map((t, i) => h('span', { className: 'rc-pill', key: i },
          t.skipped || t.score == null ? formulaRatingText(t.rating) : t.score + '%'));
        return h('div', { className: 'rc-trend-row', key: art.id },
          h('div', { className: 'rc-trend-main' },
            h('b', { title: art.title }, art.title),
            h('span', { className: 'rc-muted' },
              tr('statAvg') + ' ' + (art.avgScore == null ? '—' : art.avgScore + '%')
              + ' · ' + tr('times', { n: art.sessions })
              + (art.mode === 'formula' ? ' · ' + tr('modeFormula') : ''))),
          h('div', { className: 'rc-trend-visual' },
            art.mode !== 'formula' && graded.length > 1
              ? h(Sparkline, { values: graded.map((t) => t.score) })
              : null,
            art.mode === 'formula'
              ? h('div', { className: 'rc-trend-pills' }, pills)
              : h('span', { className: 'rc-trend-last' }, lastText)));
      };

      const filterBar = h('div', { className: 'rc-filters' },
        h('select', {
          className: 'rc-input rc-select', value: filters.articleId, 'aria-label': tr('articleName'),
          onChange: (e) => setFilters({ ...filters, articleId: e.target.value })
        },
        h('option', { value: '' }, tr('allArticles')),
        (a.articles || []).map((art) => h('option', { value: art.id, key: art.id }, art.title))),
        h('select', {
          className: 'rc-input rc-select', value: filters.mode, 'aria-label': tr('fMode'),
          onChange: (e) => setFilters({ ...filters, mode: e.target.value })
        },
        h('option', { value: '' }, tr('allTypes')),
        h('option', { value: 'text' }, tr('modeText')),
        h('option', { value: 'formula' }, tr('modeFormula'))),
        h('select', {
          className: 'rc-input rc-select', value: filters.days, 'aria-label': tr('time'),
          onChange: (e) => setFilters({ ...filters, days: e.target.value })
        },
        h('option', { value: '' }, tr('allTime')),
        h('option', { value: '7' }, tr('last7Days')),
        h('option', { value: '30' }, tr('last30Days'))));

      const table = rows && rows.length
        ? h('div', { className: 'rc-tablewrap' },
          h('table', { className: 'rc-table' },
            h('thead', null, h('tr', null,
              h('th', null, tr('time')), h('th', null, tr('articleName')), h('th', null, tr('score')),
              h('th', null, tr('duration')), h('th', null, tr('rung')))),
            h('tbody', null, rows.map((s) => h('tr', { key: s.id },
              h('td', { className: 'rc-muted' }, fmtDate(s.at)),
              h('td', null, s.title),
              s.skipped
                ? h('td', null, h('span', { className: 'rc-pill' }, formulaRatingText(s.rating)))
                : h('td', { style: { color: scoreColor(s.score), fontWeight: 500 } }, s.score + '%'),
              h('td', { className: 'rc-muted' }, fmtClock(s.elapsedSec)),
              h('td', { className: 'rc-muted' }, (s.stageBefore + 1) + ' → ' + (s.stageAfter + 1)))))))
        : h('div', { className: 'rc-empty' }, tr('historyEmpty'));

      return h('div', null,
        h('div', { className: 'rc-grid' },
          tile(a.week.total, tr('weekDone')),
          tile(a.week.avg == null ? '—' : a.week.avg + '%', tr('weekAvg')),
          tile(todayDue, tr('statDue'))),
        h('div', { className: 'rc-analytics-grid' },
          h('div', { className: 'rc-card' },
            h('div', { className: 'rc-card-title' }, tr('forecastTitle')),
            bars(forecast, (x) => x.count || 0, (x, i) => (i === 0 ? tr('todayLabel') : x.date.slice(5)), maxForecast)),
          h('div', { className: 'rc-card' },
            h('div', { className: 'rc-card-title' }, tr('weekDone')),
            bars(weekDays, (x) => x.count || 0, (x) => x.date.slice(5), maxWeek))),
        h('div', { className: 'rc-analytics-grid' },
          h('div', { className: 'rc-card' },
            h('div', { className: 'rc-card-title' }, tr('trendTitle')),
            (a.articles || []).length
              ? (a.articles || []).slice(0, 8).map(trendRow)
              : h('div', { className: 'rc-muted' }, tr('noTrend'))),
          h('div', { className: 'rc-card' },
            h('div', { className: 'rc-card-title' }, tr('weakTitle')),
            (a.weakClauses || []).length
              ? (a.weakClauses || []).slice(0, 8).map((w, i) => h('div', { className: 'rc-weak', key: i },
                h('div', { className: 'rc-weak-head' },
                  h('span', { className: 'rc-weak-text' }, w.text),
                  h('span', { className: 'rc-pill bad' }, tr('times', { n: w.count }))),
                h('div', { className: 'rc-muted' },
                  (w.articleTitle || '') + ' · ' + tr('score') + ' ' + Math.round((w.avgSim || 0) * 100) + '%')))
              : h('div', { className: 'rc-muted' }, tr('noWeak')))),
        h('div', { className: 'rc-h' }, h('span', null, tr('tabHistory')), h('span', { className: 'ln' })),
        filterBar,
        loadingRows && rows == null
          ? h('div', { className: 'rc-muted' }, tr('loading'))
          : table);
    }

    /* ------------------------------------------------------------------ *
     * Settings
     * ------------------------------------------------------------------ */
    function Settings(props) {
      const st = (props.data && props.data.settings) || {
        intervals: ['12h', '24h', '2d', '4d', '7d', '15d', '30d', '60d', '120d'],
        strictPunct: false
      };
      const localCount = ((props.data && props.data.articles) || []).length;
      const [intervals, setIntervals] = useState((st.intervals || []).join(', '));
      const [strict, setStrict] = useState(!!st.strictPunct);
      const [badge, setBadge] = useState(st.showBadge !== false);
      const [saved, setSaved] = useState(false);
      const [err, setErr] = useState('');
      const [msg, setMsg] = useState('');
      const [pending, setPending] = useState(null);
      const [confirmReplace, setConfirmReplace] = useState(false);
      const [busyImport, setBusyImport] = useState(false);

      const save = async () => {
        try {
          await api('settings', { intervals, strictPunct: strict, showBadge: badge });
          setSaved(true);
          setErr('');
          setTimeout(() => setSaved(false), 1500);
          props.refresh();
        } catch (e) {
          setErr(String(e.message || e));
        }
      };

      const exportBackup = async () => {
        try {
          const backup = await api('backup');
          const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'recite-backup-' + new Date().toISOString().slice(0, 10) + '.json';
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          setErr('');
          setMsg(tr('exported'));
        } catch (e) {
          setErr(String(e.message || e));
        }
      };

      const pickImport = async (e) => {
        const input = e && e.target;
        const file = input && input.files && input.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          const payload = parsed && parsed.format === 'recite-backup' ? parsed.data : parsed;
          if (!payload || !Array.isArray(payload.articles)) throw new Error('invalid');
          setPending({ backup: parsed, count: payload.articles.length, name: file.name || 'backup.json' });
          setConfirmReplace(false);
          setErr('');
          setMsg('');
        } catch {
          setPending(null);
          setErr(tr('importInvalid'));
        } finally {
          if (input) input.value = '';
        }
      };

      const runImport = async (mode) => {
        if (!pending || busyImport) return;
        setBusyImport(true);
        try {
          const r = await api('import', { backup: pending.backup, mode });
          setPending(null);
          setConfirmReplace(false);
          setErr('');
          setMsg(mode === 'replace'
            ? tr('importDoneReplace', { added: r.articles.added })
            : tr('importDoneMerge', {
              added: r.articles.added,
              renamed: r.articles.renamed,
              skipped: r.articles.skipped
            }));
          await props.refresh();
        } catch (e) {
          setErr(String(e.message || e));
        } finally {
          setBusyImport(false);
        }
      };

      return h('div', { style: { maxWidth: '560px' } },
        err ? h('div', { className: 'rc-err' }, err) : null,
        msg ? h('div', { className: 'rc-ok' }, msg) : null,
        h('div', { className: 'rc-setting' },
          h('b', null, tr('intervals')),
          h('div', { className: 'h' }, tr('intervalsHint')),
          h('input', { className: 'rc-input', value: intervals, onChange: (e) => setIntervals(e.target.value) })),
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
        h('div', { className: 'rc-setting', style: { marginTop: '22px' } },
          h('b', null, tr('backupTitle')),
          h('div', { className: 'h' }, tr('backupHint')),
          h('div', { className: 'rc-row' },
            h('button', { className: 'rc-btn', type: 'button', onClick: exportBackup }, tr('exportBackup')),
            h('label', { className: 'rc-btn ghost', style: { cursor: 'pointer' } },
              tr('importBackup'),
              h('input', {
                className: 'rc-import-input', type: 'file', accept: '.json,application/json',
                style: { display: 'none' }, onChange: pickImport
              }))),
          pending
            ? h('div', { className: 'rc-note', style: { marginTop: '10px' } },
              h('div', null, pending.name + ' — ' + tr('importSummary', { n: pending.count, m: localCount })),
              confirmReplace
                ? h('div', null,
                  h('div', { className: 'rc-muted', style: { marginTop: '8px' } }, tr('importReplaceWarn')),
                  h('div', { className: 'rc-row', style: { marginTop: '8px' } },
                    h('button', { className: 'rc-btn danger', type: 'button', disabled: busyImport, onClick: () => runImport('replace') }, tr('importReplaceConfirm')),
                    h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => setConfirmReplace(false) }, tr('importCancel'))))
                : h('div', { className: 'rc-row', style: { marginTop: '8px' } },
                  h('button', { className: 'rc-btn primary', type: 'button', disabled: busyImport, onClick: () => runImport('merge') }, tr('importMerge')),
                  h('button', { className: 'rc-btn danger', type: 'button', disabled: busyImport, onClick: () => setConfirmReplace(true) }, tr('importReplace')),
                  h('button', { className: 'rc-btn ghost', type: 'button', onClick: () => { setPending(null); setConfirmReplace(false); } }, tr('importCancel'))))
            : null),
        h('div', { className: 'rc-muted', style: { marginTop: '16px', wordBreak: 'break-all' } },
          tr('statePath') + tr('colon') + ((props.data && props.data.statePath) || '—')));
    }

    /* ------------------------------------------------------------------ *
     * Client plugin
     * ------------------------------------------------------------------ */
    return {
      locales: DICTS,
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctxRef = ctx;
        const styles = stylesBuiltin || ctx.get('styles');
        if (styles && styles.insert) {
          try { ctx.effect(() => styles.insert(CSS), 'recite:styles'); } catch { /* style tags render with the components */ }
        }

        localeRef = ctx.get('locale') || null;
        try { localeSnapshot = localeRef && localeRef.getLocale ? localeRef.getLocale() : null; } catch { localeSnapshot = null; }
        themeRef = ctx.get('theme') || null;
        ctxLayout = ctx.get('layout') || null;
        try {
          if (themeRef && themeRef.getTheme) {
            const snap = themeRef.getTheme();
            if (snap && snap.active && snap.active.colorScheme) colorScheme = snap.active.colorScheme;
          }
        } catch { /* keep the light default */ }
        registerLocaleDicts();
        if (typeof ctx.on === 'function') {
          ctx.effect(() => {
            const offLocale = ctx.on('locale/change', (snap) => {
              if (snap && typeof snap === 'object') localeSnapshot = snap;
              if (navRelabel) navRelabel();
              notifyRuntime();
            });
            const offTheme = ctx.on('theme/change', (snap) => {
              if (snap && snap.active && snap.active.colorScheme) colorScheme = snap.active.colorScheme;
              notifyRuntime();
            });
            return () => {
              if (typeof offLocale === 'function') offLocale();
              if (typeof offTheme === 'function') offTheme();
            };
          }, 'recite:runtime-signals');
        }

        // The sidebar resolves its row label from this registration, so the due
        // count rides in the label ("Recite · 3") and updates by re-registering.
        const navLabel = () => (navBadgeOn && navDue > 0 ? tr('nav') + ' · ' + navDue : tr('nav'));
        ctx.slots.inject('sidebar.panellist', () => {
          const mount = (label) => ctx.slots.register({
            name: 'sidebar.panellist',
            id: 'recite',
            order: 15,
            label
          }, NavIcon);
          let last = navLabel();
          let dispose = mount(last);
          navRelabel = () => {
            const next = navLabel();
            if (next === last) return;
            last = next;
            dispose();
            dispose = mount(next);
          };
          const poll = async (preloaded) => {
            if (ensureLocaleService()) notifyRuntime();
            try {
              const d = preloaded || await api('state');
              navDue = d.due ? d.due.length : 0;
              navBadgeOn = !d.settings || d.settings.showBadge !== false;
              navRelabel();
            } catch { /* keep the previous label */ }
          };
          navRefresh = poll;
          poll();
          const id = setInterval(poll, 60000);
          return () => {
            clearInterval(id);
            dispose();
            if (navRefresh === poll) navRefresh = null;
            navRelabel = null;
          };
        });

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'recite'
        }, Page));
      }
    };
  }
});
