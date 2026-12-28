"""A small web server that only this computer can use."""
import errno
import http.server
import sys
import threading
import urllib.parse

HERE_ONLY = ("127.0.0.1", "localhost", "::1")


class PortError(Exception):
    pass


def is_local(headers):
    """False if the request comes from some other website that is open in the same browser."""
    host = headers.get("Host", "")
    try:
        if urllib.parse.urlsplit("//" + host).hostname not in HERE_ONLY:
            return False
    except ValueError:
        return False
    origin = headers.get("Origin")
    return origin is None or origin == "http://" + host


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def parse_request(self):
        if not super().parse_request():
            return False
        if not is_local(self.headers):
            self.close_connection = True
            self.reply(b"only from this computer", "text/plain", 403)
            return False
        return True

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        super().end_headers()

    def reply(self, body, kind="application/json", code=200):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        if code != 204:
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = sys.platform != "win32"   # on Windows this would let two programs share a port

    def handle_error(self, request, client_address):
        pass   # the browser went away


def serve(handler, port):
    try:
        server = Server(("127.0.0.1", port), handler)
    except OSError as problem:
        if problem.errno == errno.EADDRINUSE:
            raise PortError("Port %d is in use. Is this program already running?" % port)
        raise PortError("Could not open port %d: %s" % (port, problem.strerror))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server
