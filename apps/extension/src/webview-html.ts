export interface WebviewHtmlOptions {
	/** `webview.cspSource`: the only origin scripts, styles, images, and fonts may load from. */
	cspSource: string;
	scriptUri: string;
	styleUri: string;
}

/**
 * The page the tab loads. No inline scripts and no remote origins: everything comes from the
 * extension's bundled files, which are the only files the webview may read.
 */
export function buildWebviewHtml(options: WebviewHtmlOptions): string {
	const { cspSource, scriptUri, styleUri } = options;
	const csp = [
		"default-src 'none'",
		`style-src ${cspSource}`,
		`script-src ${cspSource}`,
		`img-src ${cspSource} data:`,
		`font-src ${cspSource}`,
	].join('; ');
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta http-equiv="Content-Security-Policy" content="${csp}">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<link rel="stylesheet" href="${styleUri}">
	<title>Mittr Code</title>
</head>
<body>
	<div id="root"></div>
	<script type="module" src="${scriptUri}"></script>
</body>
</html>
`;
}
