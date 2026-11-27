import { useEffect, useRef } from "react";
import { history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { EditorState, StateEffect, StateField } from "@codemirror/state";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { Decoration, EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { defaultKeymap } from "@codemirror/commands";

const syntaxStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword], color: "var(--syntax-keyword)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--syntax-string)" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--syntax-number)" },
  { tag: [tags.comment, tags.lineComment], color: "var(--syntax-comment)" },
  { tag: [tags.function(tags.variableName), tags.definition(tags.variableName)], color: "var(--syntax-function)" },
  { tag: [tags.operator, tags.punctuation], color: "var(--syntax-operator)" },
  { tag: tags.variableName, color: "var(--syntax-variable)" },
]);

const editorTheme = EditorView.theme(
  {
    "&": { height: "100%", color: "var(--editor-foreground)", backgroundColor: "var(--editor-surface)" },
    ".cm-scroller": { overflow: "auto", fontFamily: "var(--font-mono)", fontSize: "13px", lineHeight: "1.75" },
    ".cm-content": { padding: "18px 0", caretColor: "var(--editor-caret)" },
    ".cm-gutters": { backgroundColor: "var(--editor-gutter)", color: "var(--editor-line-number)", border: "none", minWidth: "48px" },
    ".cm-activeLineGutter": { backgroundColor: "var(--editor-active)" },
    ".cm-activeLine": { backgroundColor: "var(--editor-active)" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { backgroundColor: "var(--editor-selection) !important" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--editor-caret)" },
    ".cm-line": { padding: "0 20px" },
    "&.cm-focused": { outline: "none" },
  },
  { dark: true },
);

const setTraceLine = StateEffect.define<number | null>();
const traceLineField = StateField.define({
  create: () => Decoration.none,
  update(decorations, transaction) {
    decorations = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(setTraceLine)) {
        const line = effect.value;
        if (line && line <= transaction.state.doc.lines) {
          decorations = Decoration.set([
            Decoration.line({ class: "tm-trace-active-line" }).range(transaction.state.doc.line(line).from),
          ]);
        } else {
          decorations = Decoration.none;
        }
      }
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  activeLine?: number | undefined;
}

export function CodeEditor({ value, onChange, activeLine }: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          drawSelection(),
          history(),
          python(),
          traceLineField,
          syntaxHighlighting(syntaxStyle),
          editorTheme,
          EditorView.lineWrapping,
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
      parent: host,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || view.state.doc.toString() === value) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: setTraceLine.of(activeLine ?? null) });
  }, [activeLine]);

  return <div ref={hostRef} className="tm-code-editor" aria-label="Python code editor" />;
}