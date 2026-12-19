"""Exercise the compiled client and real curl against an isolated local TLS server."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
from pathlib import Path
import shutil
import ssl
import subprocess
import tempfile
import threading
import unittest

BINARY = Path(__file__).resolve().parents[1] / "kindle/native/build/kindle-dashboard-local"


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.server.requests.append((self.path, self.headers.get("X-Dashboard-Read-Token"),
                                     self.headers.get("X-Dashboard-Toggle-Token")))
        if self.path == "/redirect":
            self.send_response(307)
            self.send_header("Location", "/unexpected")
            self.end_headers()
        else:
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'{"ok":true,"lists":[]}')

    def log_message(self, *args):
        pass


@unittest.skipUnless(shutil.which("openssl") and shutil.which("curl"), "requires openssl and curl")
class DashboardTransport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.root = Path(temp.name)
        config = cls.root / "openssl.cnf"
        config.write_text("[req]\ndistinguished_name=dn\nx509_extensions=ext\n[dn]\n"
                          "[ext]\nsubjectAltName=IP:127.0.0.1\nbasicConstraints=CA:TRUE\n")
        subprocess.run(["openssl", "req", "-newkey", "rsa:2048", "-nodes", "-x509", "-days", "1",
                        "-config", str(config), "-subj", "/CN=localhost", "-keyout", "key.pem",
                        "-out", "cert.pem"], cwd=cls.root, capture_output=True, check=True)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cls.root / "cert.pem", cls.root / "key.pem")
        cls.server = HTTPServer(("127.0.0.1", 0), Handler)
        cls.server.socket = context.wrap_socket(cls.server.socket, server_side=True)
        cls.addClassCleanup(cls.server.server_close)
        cls.addClassCleanup(cls.server.shutdown)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = f"https://127.0.0.1:{cls.server.server_port}"
        # Record the command line while forwarding the private stdin unchanged.
        wrapper = cls.root / "curl"
        wrapper.write_text('#!/bin/sh\necho "$@" > args\nexec "' + shutil.which("curl") + '" "$@"\n')
        wrapper.chmod(0o700)

    def run_client(self, url, *extra):
        self.server.requests = []
        env = {"PATH": str(self.root) + os.pathsep + os.environ["PATH"],
               "CURL_CA_BUNDLE": str(self.root / "cert.pem"), "HOME": str(self.root)}
        result = subprocess.run([BINARY, "--once", "--url", url, *extra], env=env, cwd=self.root,
                                input="fixture-read\nfixture-toggle\n", capture_output=True,
                                timeout=10, text=True)
        self.assertNotIn("fixture-", result.stdout + result.stderr)
        self.assertFalse(list(self.root.glob("*.json")))
        self.assertFalse(list(self.root.glob("*.pgm")))
        return result

    def test_headers_stay_out_of_arguments(self):
        result = self.run_client(self.url + "/data")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.server.requests, [("/data", "fixture-read", "fixture-toggle")])
        self.assertNotIn("fixture-", (self.root / "args").read_text())

    def test_redirect_is_a_failure(self):
        result = self.run_client(self.url + "/redirect")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual([r[0] for r in self.server.requests], ["/redirect"])

    def test_unsafe_config_rejected_before_network(self):
        for url, args in [(self.url.replace("https:", "http:") + "/data", []),
                          (self.url + "/data?read_token=example", []),
                          (self.url + "/data", ["--events-url", "https://other.invalid/events"])]:
            self.assertNotEqual(self.run_client(url, *args).returncode, 0)
            self.assertEqual(self.server.requests, [])


if __name__ == "__main__":
    unittest.main()
