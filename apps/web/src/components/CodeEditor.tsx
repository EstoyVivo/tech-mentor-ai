import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { sql, PostgreSQL } from '@codemirror/lang-sql';
import { php } from '@codemirror/lang-php';
import { oneDark } from '@codemirror/theme-one-dark';
import { useTheme } from '../context/ThemeContext';
import type { Language } from '../lib/types';

const ext = (lang: Language) => {
  switch (lang) {
    case 'python':
      return [python()];
    case 'sql':
      return [sql({ dialect: PostgreSQL })];
    case 'php':
      return [php({ plain: true })];
    case 'typescript':
      return [javascript({ typescript: true })];
    case 'csharp':
      return [javascript()]; // resaltado aproximado (sintaxis tipo C)
    default:
      return [javascript()];
  }
};

export function CodeEditor({ value, onChange, language, onRun }: { value: string; onChange: (v: string) => void; language: Language; onRun?: () => void }) {
  const { dark } = useTheme();
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      height="100%"
      theme={dark ? oneDark : 'light'}
      extensions={ext(language)}
      basicSetup={{ tabSize: language === 'python' ? 4 : 2, foldGutter: false }}
      className="h-full"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          onRun?.();
        }
      }}
    />
  );
}
