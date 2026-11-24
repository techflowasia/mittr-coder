import { useId, useLayoutEffect, useRef, useState } from 'react';

export interface TopDropdownOption {
	value: string;
	label: string;
}

interface TopDropdownProps {
	label: string;
	value: string;
	options: TopDropdownOption[];
	disabled?: boolean;
	className?: string;
	onChange: (value: string) => void;
}

export function TopDropdown({ label, value, options, disabled = false, className = '', onChange }: TopDropdownProps) {
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(() => Math.max(0, options.findIndex((option) => option.value === value)));
	const listId = useId();
	const triggerRef = useRef<HTMLButtonElement>(null);
	const dropdownRef = useRef<HTMLDivElement>(null);
	const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({});
	const selected = options.find((option) => option.value === value);

	useLayoutEffect(() => {
		if (!open || label !== 'Mode' || !triggerRef.current) {
			return;
		}
		const composer = triggerRef.current.closest('.composer-box');
		if (!composer) {
			return;
		}
		const popup = triggerRef.current.parentElement?.querySelector('.top-dropdown-list');
		if (!popup) {
			return;
		}
		const update = () => {
			const rect = composer.getBoundingClientRect();
			const width = rect.width;
			const left = rect.left;
			setPopupStyle({
				position: 'fixed',
				left,
				right: 'auto',
				width,
				minWidth: width,
				maxWidth: width,
				boxSizing: 'border-box',
				bottom: window.innerHeight - rect.top + 6,
			});
			popup.setAttribute('data-chat-width', String(width));
		};
		update();
		window.addEventListener('resize', update);
		window.addEventListener('scroll', update, true);
		return () => {
			window.removeEventListener('resize', update);
			window.removeEventListener('scroll', update, true);
		};
	}, [open, label]);

	useLayoutEffect(() => {
		if (!open) {
			return;
		}
		const handleOutsideInteraction = (event: Event) => {
			if (event.target instanceof Node && !dropdownRef.current?.contains(event.target)) {
				setOpen(false);
			}
		};
		document.addEventListener('pointerdown', handleOutsideInteraction, true);
		document.addEventListener('click', handleOutsideInteraction, true);
		return () => {
			document.removeEventListener('pointerdown', handleOutsideInteraction, true);
			document.removeEventListener('click', handleOutsideInteraction, true);
		};
	}, [open]);

	const close = (restoreFocus = false) => {
		setOpen(false);
		if (restoreFocus) {
			document.getElementById(`${listId}-trigger`)?.focus();
		}
	};

	const choose = (index: number) => {
		const option = options[index];
		if (option) {
			onChange(option.value);
		}
		close(true);
	};

	return (
		<div ref={dropdownRef} className={`top-dropdown ${className}`.trim()}>
			<button
				id={`${listId}-trigger`}
				ref={triggerRef}
				type="button"
				className="top-dropdown-trigger"
				aria-label={label}
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-controls={listId}
				disabled={disabled}
				onClick={() => {
					setActive(Math.max(0, options.findIndex((option) => option.value === value)));
					setOpen((current) => !current);
				}}
				onKeyDown={(event) => {
					if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
						event.preventDefault();
						if (!open) {
							setOpen(true);
						}
						setActive((current) => options.length ? (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length : 0);
					} else if (event.key === 'Enter' || event.key === ' ') {
						event.preventDefault();
						if (open) {
							choose(active);
						} else {
							setOpen(true);
						}
					} else if (event.key === 'Escape' && open) {
						event.preventDefault();
						close();
					}
				}}
			>
				{selected?.label ?? value}
			</button>
			{open && (
				<div id={listId} className="top-dropdown-list" style={label === 'Mode' ? popupStyle : undefined} role="listbox" aria-label={label}>
					{options.map((option, index) => (
						<button
							key={option.value}
							type="button"
							role="option"
							aria-selected={option.value === value}
							className={`top-dropdown-option${index === active ? ' active' : ''}`}
							onMouseEnter={() => setActive(index)}
							onClick={() => choose(index)}
						>
							{option.label}
						</button>
					))}
				</div>
			)}
		</div>
	);
}
