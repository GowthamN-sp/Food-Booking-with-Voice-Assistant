"""Database-backed fixed windows shared by workers, without paid Redis.

REMOTE_ADDR is deliberately used instead of trusting arbitrary forwarded headers.
Behind a proxy this may share a bucket across visitors; the global voice cap also
protects the provider budget. Limits are abuse mitigation, not DDoS protection.
"""
import hashlib
import logging
import time
from functools import wraps
from django.conf import settings
from django.db import transaction
from django.http import JsonResponse
from .models import RateLimitBucket

logger = logging.getLogger(__name__)


def consume(key, limit, seconds=60):
    window = int(time.time()) // seconds
    with transaction.atomic():
        bucket, _ = RateLimitBucket.objects.get_or_create(key=key)
        bucket = RateLimitBucket.objects.select_for_update().get(pk=bucket.pk)
        if bucket.window != window:
            bucket.window, bucket.count = window, 0
        if bucket.count >= limit:
            return False
        bucket.count += 1
        bucket.save(update_fields=['window', 'count'])
    return True


def rate_limit(scope):
    def decorate(view):
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            digest = hashlib.sha256(request.META.get('REMOTE_ADDR', 'unknown').encode()).hexdigest()
            try:
                if scope == 'voice':
                    allowed = consume('voice:global', settings.VOICE_GLOBAL_RATE_LIMIT)
                    limit = settings.VOICE_RATE_LIMIT
                else:
                    allowed, limit = True, settings.AUTH_RATE_LIMIT
                if allowed:
                    allowed = consume(f'{scope}:{digest}', limit)
                # Bounded cleanup prevents stale client buckets accumulating forever.
                if int(time.time()) % 60 == 0:
                    RateLimitBucket.objects.filter(window__lt=int(time.time()) // 60 - 1440).delete()
            except Exception as exc:
                logger.warning('Rate limiter unavailable (%s)', type(exc).__name__)
                return JsonResponse({'success': False, 'error': 'Service temporarily unavailable. Please retry.'}, status=503)
            if not allowed:
                response = JsonResponse({'success': False, 'error': 'Too many requests. Please wait a minute or use the menu.'}, status=429)
                response['Retry-After'] = '60'
                return response
            return view(request, *args, **kwargs)
        return wrapped
    return decorate
