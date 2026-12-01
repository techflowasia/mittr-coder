import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import { CopyIcon } from './icons';

function textOf(node: ReactNode): string {
	if (typeof node === 'string' || typeof node === 'number') {
		return String(node);
	}
	if (Array.isArray(node)) {
		return node.map(textOf).join('');
	}
	if (node && typeof node === 'object' && 'props' in node) {
		return textOf((node as { props: { children?: ReactNode } }).props.children);
	}
	return '';
}

function CodeBlock({ children }: { children?: ReactNode }) {
	const [label, setLabel] = useState('Copy');
	const code = textOf(children).replace(/\n$/, '');
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(code);
			setLabel('Copied');
		} catch {
			setLabel('Copy failed');
		}
		setTimeout(() => setLabel('Copy'), 1500);
	};
	return (
		<div className="codeblock">
			<button type="button" className="copy" onClick={copy} aria-label={`${label} code`} title={`${label} code`}>
				<CopyIcon />
			</button>
			<pre>{children}</pre>
		</div>
	);
}

/** Renders model output as markdown. Raw HTML in the text is never turned into elements. */
export function Markdown({ text }: { text: string }) {
	return (
		<div className="markdown">
			<ReactMarkdown components={{ pre: CodeBlock }}>{text}</ReactMarkdown>
		</div>
	);
}
