"""Portable, menu-only JSON transfer. No users, passwords, carts or orders."""
import json
from pathlib import Path
from django.core.management.base import BaseCommand, CommandError
from django.core.serializers.json import DjangoJSONEncoder
from django.core.exceptions import ValidationError
from django.core.management.color import no_style
from django.db import connection, transaction
from app.models import FoodItems

FIELDS = ('foodid', 'foodname', 'description', 'price', 'category', 'imagename',
          'isavailable', 'rating', 'stock', 'trackinventory')


class Command(BaseCommand):
    help = 'Export menu/category data or preview an idempotent import. Import writes only with --apply.'

    def add_arguments(self, parser):
        parser.add_argument('action', choices=['export', 'import'])
        parser.add_argument('path')
        parser.add_argument('--apply', action='store_true')

    def handle(self, *args, **options):
        path = Path(options['path'])
        if options['action'] == 'export':
            rows = list(FoodItems.objects.order_by('foodid').values(*FIELDS))
            try:
                # Exclusive creation avoids accidentally overwriting the only backup.
                with path.open('x', encoding='utf-8') as output:
                    json.dump({'version': 1, 'items': rows}, output, cls=DjangoJSONEncoder, indent=2, ensure_ascii=False)
            except OSError as exc:
                raise CommandError(f'Cannot create export: {exc}') from exc
            self.stdout.write(f'Exported {len(rows)} menu items with categories and image paths.')
            return
        try:
            payload = json.loads(path.read_text(encoding='utf-8'))
            if payload.get('version') != 1 or not isinstance(payload.get('items'), list):
                raise ValueError('Expected version 1 menu export.')
            rows = payload['items']
            seen_ids, seen_names = set(), set()
            for row in rows:
                if not isinstance(row, dict) or set(row) != set(FIELDS):
                    raise ValueError('Unexpected or missing menu fields.')
                if isinstance(row['foodid'], bool) or not isinstance(row['foodid'], int) or row['foodid'] < 1:
                    raise ValueError('Food IDs must be positive integers.')
                name = str(row['foodname']).casefold()
                if row['foodid'] in seen_ids or name in seen_names:
                    raise ValueError('Duplicate food ID or name in export.')
                seen_ids.add(row['foodid']); seen_names.add(name)
                candidate = FoodItems(**row)
                candidate.full_clean(exclude=['dateadded'], validate_unique=False)
                if candidate.price <= 0 or candidate.stock < 0 or candidate.trackinventory not in (0, 1):
                    raise ValueError('Invalid price or inventory settings.')
        except (OSError, ValueError, TypeError, AttributeError, ValidationError) as exc:
            raise CommandError(f'Invalid menu file: {exc}') from exc
        inserted = skipped = 0
        with transaction.atomic():
            for row in rows:
                existing = FoodItems.objects.filter(pk=row['foodid']).first()
                name_match = FoodItems.objects.filter(foodname__iexact=row['foodname']).first()
                if existing and existing.foodname.casefold() != row['foodname'].casefold():
                    raise CommandError(f"ID {row['foodid']} belongs to a different dish; use an empty target database.")
                if name_match and name_match.pk != row['foodid']:
                    raise CommandError(f"Dish {row['foodname']} has a different ID; use an empty target database.")
                if existing:
                    skipped += 1
                else:
                    if options['apply']:
                        FoodItems.objects.create(**row)
                    inserted += 1
            if options['apply']:
                with connection.cursor() as cursor:
                    for statement in connection.ops.sequence_reset_sql(no_style(), [FoodItems]):
                        cursor.execute(statement)
        verb = 'Imported' if options['apply'] else 'Would import'
        self.stdout.write(f'{verb} {inserted}; preserved {skipped} existing items. No existing rows are overwritten.')
