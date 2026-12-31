"""Serve a packaged static PWA on loopback without internet or Python packages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen
import argparse
import threading
import webbrowser


class PWAHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.wasm': 'application/wasm',
        '.webmanifest': 'application/manifest+json',
    }


def is_calculator_running(port):
    try:
        with urlopen(f'http://127.0.0.1:{port}/manifest.webmanifest', timeout=1) as response:
            body = response.read(4096).decode('utf-8', errors='ignore')
            return 'ThermoCalc' in body
    except (OSError, URLError):
        return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8080)
    parser.add_argument('--open', action='store_true', help='Open the calculator in the default browser.')
    args = parser.parse_args()
    # The repository script serves dist/; the ZIP copy sits next to index.html.
    location = Path(__file__).resolve().parent
    directory = location if (location / 'index.html').is_file() else location.parent / 'dist'
    if not (directory / 'index.html').is_file():
        parser.error('PWA files missing. Run npm run build or unpack the complete ZIP.')
    try:
        server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(PWAHandler, directory=str(directory)))
    except OSError:
        if args.open and args.port and is_calculator_running(args.port):
            url = f'http://localhost:{args.port}/'
            print(f'PWA already running: {url}', flush=True)
            webbrowser.open(url)
            return
        raise
    with server:
        url = f'http://localhost:{server.server_port}/'
        print(f'PWA: {url} (Ctrl+C to stop)', flush=True)
        timer = None
        if args.open:
            timer = threading.Timer(0.4, lambda: webbrowser.open(url))
            timer.daemon = True
            timer.start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if timer:
                timer.cancel()


if __name__ == '__main__':
    main()
