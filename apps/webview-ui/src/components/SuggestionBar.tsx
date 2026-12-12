import { CloseIcon } from './icons';

export function SuggestionBar({ suggestions, onChoose, onDismiss }: { suggestions: string[]; onChoose(text: string): void; onDismiss(): void }) {
	return <div className="suggestion-bar" role="group" aria-label="Suggested next prompts">
		{suggestions.slice(0, 3).map((text) => <button type="button" key={text} onClick={() => onChoose(text)}>{text}</button>)}
		<button type="button" aria-label="Dismiss suggestions" title="Dismiss suggestions" onClick={onDismiss}><CloseIcon /></button>
	</div>;
}
