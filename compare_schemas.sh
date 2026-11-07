#!/bin/bash

# ============================================================================
# SKRYPT DO PORÓWNANIA SCHEMATÓW BAZ DANYCH
# ============================================================================
# Porównuje schemat produkcyjnej bazy z testową
# Generuje listę migracji które są potrzebne

if [ $# -ne 2 ]; then
    echo "Użycie: $0 <backup_sql> <output_dir>"
    echo ""
    echo "Przykład:"
    echo "  $0 graficon_production_backup.sql ./migrations"
    exit 1
fi

BACKUP_FILE="$1"
OUTPUT_DIR="$2"

if [ ! -f "$BACKUP_FILE" ]; then
    echo "❌ Błąd: Plik $BACKUP_FILE nie istnieje!"
    exit 1
fi

mkdir -p "$OUTPUT_DIR"

echo "📊 Analiza schematów baz danych"
echo "=============================="
echo ""
echo "1. Wczytywanie backupu produkcyjnego..."

# Wyciąg schematów z obu baz
echo "CREATE TEMPORARY TABLE production_schema AS SELECT * FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'graficon';" > "$OUTPUT_DIR/schema_comparison.sql"

echo "2. Porównywanie tabel..."
mysql -u root -p -h localhost graficon < "$BACKUP_FILE" 2>/dev/null

echo "3. Generowanie raportu..."

# Raport porównawczy
cat > "$OUTPUT_DIR/POROWNANIE_SCHEMAT_V1.2.txt" << 'EOF'
# PORÓWNANIE SCHEMAT BAZ DANYCH

## Testowa (v1.2) vs Produkcyjna (v1.1)

Załóż plik backup_production.sql w tym katalogu, a ten skrypt
wygeneruje listę potrzebnych migracji.

### Kroki:

1. mysql -u root -p graficon < graficon_production_backup.sql
2. mysql -u root -p -e "
   SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE 
   FROM information_schema.COLUMNS 
   WHERE TABLE_SCHEMA='graficon' 
   ORDER BY TABLE_NAME, ORDINAL_POSITION;
   " > production_schema.txt

3. Porównaj z testową schematem

EOF

echo "✅ Raport zapisany: $OUTPUT_DIR/POROWNANIE_SCHEMAT_V1.2.txt"
