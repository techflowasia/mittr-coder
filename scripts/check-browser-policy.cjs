// Local CI may run without CI set. Refuse a skip before starting the build.
if (process.env.MITTR_SKIP_BROWSER === '1') {
	console.error('MITTR_SKIP_BROWSER=1 is not allowed in ci:local. Unset it to run the browser tests.');
	process.exitCode = 1;
}
