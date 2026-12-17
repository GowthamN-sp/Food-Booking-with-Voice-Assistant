"""Additive, server-owned Savora 2.0 customer records."""
from django.db import models

class Favorite(models.Model):
    user_id = models.PositiveBigIntegerField(db_index=True)
    food_id = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        constraints=[models.UniqueConstraint(fields=['user_id','food_id'],name='sv2_unique_favorite')]

class SavedAddress(models.Model):
    user_id = models.PositiveBigIntegerField(db_index=True)
    label = models.CharField(max_length=60,default='Home')
    address = models.CharField(max_length=500)
    latitude = models.DecimalField(max_digits=10,decimal_places=7,null=True,blank=True)
    longitude = models.DecimalField(max_digits=10,decimal_places=7,null=True,blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

class EchoMessage(models.Model):
    user_id = models.PositiveBigIntegerField(db_index=True)
    role = models.CharField(max_length=12)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        indexes=[models.Index(fields=['user_id','created_at'],name='sv2_echo_user_date')]
