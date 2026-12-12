/** Control, invisible and text-direction characters do not belong in a one-line label. */
export function cleanLabel(text: string, replacement = ''): string {
	return text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/g, replacement);
}
