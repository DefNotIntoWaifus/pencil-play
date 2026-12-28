"""Tests for the small web server. No camera needed."""
import http.client
import unittest

import web


class Hello(web.Handler):
    def do_GET(self):
        self.reply(b"hello", "text/plain")

    do_POST = do_GET


class WebTest(unittest.TestCase):
    def setUp(self):
        self.server = web.serve(Hello, 0)
        self.port = self.server.server_address[1]

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def ask(self, method="GET", **headers):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        c.request(method, "/", headers=headers)
        code = c.getresponse().status
        c.close()
        return code

    def test_this_computer_may_use_it(self):
        self.assertEqual(self.ask(), 200)
        self.assertEqual(self.ask(Host="localhost:1234"), 200)   # any port
        here = "127.0.0.1:%d" % self.port
        self.assertEqual(self.ask("POST", Host=here, Origin="http://" + here), 200)

    def test_other_websites_may_not(self):
        self.assertEqual(self.ask(Host="evil.example"), 403)
        self.assertEqual(self.ask(Host="127.0.0.1.evil.example"), 403)
        self.assertEqual(self.ask("POST", Origin="http://evil.example"), 403)
        self.assertEqual(self.ask("POST", Origin="null"), 403)

    def test_a_port_in_use_is_a_plain_message(self):
        with self.assertRaisesRegex(web.PortError, "in use"):
            web.serve(Hello, self.port)


if __name__ == "__main__":
    unittest.main()
