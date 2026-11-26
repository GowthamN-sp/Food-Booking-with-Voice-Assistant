"""Consistent JSON failures without exposing database details to API callers."""
import logging
from django.http import JsonResponse
from django.core.exceptions import RequestDataTooBig
from django.utils.deprecation import MiddlewareMixin

logger = logging.getLogger(__name__)


class APIErrorMiddleware(MiddlewareMixin):
    def process_exception(self, request, exception):
        if request.path.startswith('/admin/'):
            return None
        if isinstance(exception, RequestDataTooBig):
            return JsonResponse({'success': False, 'error': 'Request is too large.'}, status=413)
        logger.error('API request failed at %s (%s)', request.path, type(exception).__name__)
        return JsonResponse({'success': False, 'error': 'Service temporarily unavailable. Please retry.'}, status=503)

    def process_response(self, request, response):
        if not request.path.startswith('/static/'):
            response['Cache-Control'] = 'no-store'
        return response
