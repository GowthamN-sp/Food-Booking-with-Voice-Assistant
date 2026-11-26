"""Quote fixed legacy catalogue identifiers for MySQL and PostgreSQL.

Only developer-owned SQL templates may be passed here. Values must always be
provided to cursor.execute separately, never interpolated into the template.
"""
import re
from django.db import connection

_IDENTIFIERS = re.compile(r"\b(?:FoodItems|FoodID|FoodName|Description|Price|Category|ImageName|IsAvailable|Rating|Stock|TrackInventory|DateAdded|Quantity)\b")


def catalogue_sql(template):
    if not connection.features.has_select_for_update:
        template = template.replace(" FOR UPDATE", "")
    return _IDENTIFIERS.sub(lambda match: connection.ops.quote_name(match.group()), template)
