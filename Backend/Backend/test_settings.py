"""Tests use TEST_DATABASE_URL or in-memory SQLite; never the user's .env."""
import os
os.environ['LOAD_DOTENV'] = 'false'
os.environ['DEBUG'] = 'true'
os.environ['DJANGO_SECRET_KEY'] = 'isolated-tests-only-key'
os.environ['DATABASE_URL'] = os.getenv('TEST_DATABASE_URL', 'sqlite://:memory:')
from .settings import *  # noqa: F403
SECURE_SSL_REDIRECT = False
PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']
ALLOW_OPENAI_FALLBACK = False
