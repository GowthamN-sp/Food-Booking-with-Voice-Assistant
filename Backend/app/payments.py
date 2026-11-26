"""Keep Razorpay network failures bounded on small free-tier workers."""
import requests


class PaymentSession(requests.Session):
    def request(self, method, url, **kwargs):
        kwargs.setdefault('timeout', (5, 15))
        return super().request(method, url, **kwargs)
