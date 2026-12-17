from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies=[('app','0002_portable_schema')]
    operations=[
        migrations.CreateModel(name='Favorite',fields=[('id',models.BigAutoField(primary_key=True,serialize=False)),('user_id',models.PositiveBigIntegerField(db_index=True)),('food_id',models.PositiveIntegerField()),('created_at',models.DateTimeField(auto_now_add=True))]),
        migrations.AddConstraint(model_name='favorite',constraint=models.UniqueConstraint(fields=('user_id','food_id'),name='sv2_unique_favorite')),
        migrations.CreateModel(name='SavedAddress',fields=[('id',models.BigAutoField(primary_key=True,serialize=False)),('user_id',models.PositiveBigIntegerField(db_index=True)),('label',models.CharField(default='Home',max_length=60)),('address',models.CharField(max_length=500)),('latitude',models.DecimalField(blank=True,decimal_places=7,max_digits=10,null=True)),('longitude',models.DecimalField(blank=True,decimal_places=7,max_digits=10,null=True)),('created_at',models.DateTimeField(auto_now_add=True))]),
        migrations.CreateModel(name='EchoMessage',fields=[('id',models.BigAutoField(primary_key=True,serialize=False)),('user_id',models.PositiveBigIntegerField(db_index=True)),('role',models.CharField(max_length=12)),('content',models.TextField()),('created_at',models.DateTimeField(auto_now_add=True))],options={'indexes':[models.Index(fields=['user_id','created_at'],name='sv2_echo_user_date')]}),
    ]
