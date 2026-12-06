/* CodeMirror 6 bundle entry for Ciago OS.
   Bundled locally with bun (scripts/build_codemirror.sh) into
   public/vendor/codemirror-6.bundle.js — no runtime CDN, no repo build
   step. Exposes window.CM6 for js/app.js (the Code editor).
   Dark+ colours match the portfolio theme (editor #1E1E1E). */
import {EditorState, Compartment, Prec} from '@codemirror/state';
import {EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection} from '@codemirror/view';
import {defaultKeymap, history, historyKeymap, indentWithTab, undo, redo, selectAll} from '@codemirror/commands';
import {searchKeymap, openSearchPanel, closeSearchPanel, highlightSelectionMatches} from '@codemirror/search';
import {foldGutter, foldKeymap, syntaxHighlighting, HighlightStyle, bracketMatching, indentOnInput} from '@codemirror/language';
import {tags as t} from '@lezer/highlight';
import {closeBrackets, closeBracketsKeymap} from '@codemirror/autocomplete';
import {javascript} from '@codemirror/lang-javascript';
import {python} from '@codemirror/lang-python';
import {go} from '@codemirror/lang-go';
import {rust} from '@codemirror/lang-rust';
import {json} from '@codemirror/lang-json';
import {html} from '@codemirror/lang-html';
import {css} from '@codemirror/lang-css';
import {markdown} from '@codemirror/lang-markdown';
import {yaml} from '@codemirror/lang-yaml';
import {vim} from '@replit/codemirror-vim';
import {showMinimap} from '@replit/codemirror-minimap';

/* VS Code Dark+ token colours (same palette as the old hand-rolled
   highlighter, so open files look identical). */
const darkPlusStyle = HighlightStyle.define([
  {tag: t.keyword, color: '#569CD6'},
  {tag: [t.string, t.special(t.string)], color: '#CE9178'},
  {tag: t.number, color: '#B5CEA8'},
  {tag: t.comment, color: '#6A9955', fontStyle: 'italic'},
  {tag: t.typeName, color: '#4EC9B0'},
  {tag: t.className, color: '#4EC9B0'},
  {tag: [t.function(t.variableName), t.function(t.definition(t.variableName))], color: '#DCDCAA'},
  {tag: [t.variableName, t.definition(t.variableName)], color: '#9CDCFE'},
  {tag: [t.propertyName, t.attributeName], color: '#9CDCFE'},
  {tag: t.operator, color: '#D4D4D4'},
  {tag: [t.bool, t.null], color: '#569CD6'},
  {tag: t.tagName, color: '#569CD6'},
  {tag: t.attributeValue, color: '#CE9178'},
  {tag: t.labelName, color: '#D7BA7D'},
  {tag: t.regexp, color: '#D16969'},
  {tag: t.escape, color: '#D7BA7D'},
]);
const darkPlusHighlight = syntaxHighlighting(darkPlusStyle);
const darkPlusTheme = EditorView.theme({
  '&': {backgroundColor: '#1E1E1E', color: '#D4D4D4', height: '100%'},
  '.cm-content': {caretColor: '#FFFFFF', fontFamily: "Consolas,'Courier New',monospace"},
  '.cm-cursor, .cm-dropCursor': {borderLeftColor: '#FFFFFF'},
  '.cm-activeLine': {backgroundColor: '#2A2D2E'},
  '.cm-activeLineGutter': {backgroundColor: '#2A2D2E', color: '#FFFFFF'},
  '.cm-gutters': {backgroundColor: '#1E1E1E', color: '#858585', border: 'none'},
  '.cm-lineNumbers .cm-gutterElement': {padding: '0 6px 0 8px'},
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {background: 'rgba(38,79,120,.6)'},
  '.cm-searchMatch': {backgroundColor: 'rgba(234,179,8,.4)'},
  '.cm-searchMatch-selected': {backgroundColor: 'rgba(234,179,8,.7)'},
  '.cm-foldGutter .cm-gutterElement': {color: '#858585', cursor: 'pointer'},
  '.cm-scroller': {overflow: 'auto'},
}, {dark: true});

/* Light variant for the editor settings theme picker. */
const lightStyle = HighlightStyle.define([
  {tag: t.keyword, color: '#0000FF'},
  {tag: [t.string, t.special(t.string)], color: '#A31515'},
  {tag: t.number, color: '#098658'},
  {tag: t.comment, color: '#008000', fontStyle: 'italic'},
  {tag: t.typeName, color: '#267F99'},
  {tag: t.className, color: '#267F99'},
  {tag: [t.function(t.variableName), t.function(t.definition(t.variableName))], color: '#795E26'},
  {tag: [t.variableName, t.definition(t.variableName)], color: '#001080'},
  {tag: [t.propertyName, t.attributeName], color: '#001080'},
  {tag: t.operator, color: '#000000'},
  {tag: [t.bool, t.null], color: '#0000FF'},
  {tag: t.tagName, color: '#800000'},
  {tag: t.attributeValue, color: '#0000FF'},
]);
const lightHighlight = syntaxHighlighting(lightStyle);
const lightTheme = EditorView.theme({
  '&': {backgroundColor: '#FFFFFF', color: '#000000', height: '100%'},
  '.cm-content': {caretColor: '#000000', fontFamily: "Consolas,'Courier New',monospace"},
  '.cm-cursor, .cm-dropCursor': {borderLeftColor: '#000000'},
  '.cm-activeLine': {backgroundColor: '#F5F5F5'},
  '.cm-activeLineGutter': {backgroundColor: '#F5F5F5', color: '#000000'},
  '.cm-gutters': {backgroundColor: '#FFFFFF', color: '#237893', border: 'none'},
  '.cm-lineNumbers .cm-gutterElement': {padding: '0 6px 0 8px'},
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {background: 'rgba(173,214,255,.6)'},
  '.cm-searchMatch': {backgroundColor: 'rgba(234,179,8,.4)'},
  '.cm-searchMatch-selected': {backgroundColor: 'rgba(234,179,8,.7)'},
  '.cm-scroller': {overflow: 'auto'},
});

function fontTheme(px) {
  const n = Math.max(12, Math.min(18, px | 0));
  return EditorView.theme({
    '.cm-content': {fontSize: n + 'px', lineHeight: (n + 5) + 'px'},
    '.cm-gutters': {fontSize: n + 'px', lineHeight: (n + 5) + 'px'},
  });
}

const langs = {
  js: () => javascript(),
  jsx: () => javascript({jsx: true}),
  ts: () => javascript({typescript: true}),
  tsx: () => javascript({jsx: true, typescript: true}),
  py: () => python(),
  go: () => go(),
  rs: () => rust(),
  json: () => json(),
  html: () => html(),
  css: () => css(),
  md: () => markdown(),
  yaml: () => yaml(),
  yml: () => yaml(),
};

window.CM6 = {
  version: 'cm6-bundle-1',
  EditorView, EditorState, Compartment, Prec,
  keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection,
  defaultKeymap, history, historyKeymap, indentWithTab, undo, redo, selectAll,
  searchKeymap, openSearchPanel, closeSearchPanel, highlightSelectionMatches,
  foldGutter, foldKeymap, bracketMatching, indentOnInput,
  closeBrackets, closeBracketsKeymap,
  langs, vim, showMinimap,
  darkPlusHighlight, darkPlusTheme, lightHighlight, lightTheme, fontTheme,
};
