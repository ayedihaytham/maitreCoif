#!/usr/bin/env bash
# Sauvegarde de la base dans /opt/maitre-coif/backups (format pg_dump « custom », compressé).
#   ./scripts/backup-db.sh [étiquette]      -> backups/maitrecoif-AAAAMMJJ-HHMMSS-<étiquette>.dump
# Conservation PAR ÉTIQUETTE : 14 sauvegardes quotidiennes (deux semaines), 10 de chaque autre sorte (avant-deploiement,
# manuelle…). Ainsi, des déploiements fréquents n'effacent jamais les sauvegardes des nuits précédentes.
# Copiez le dossier hors du serveur (rclone, rsync...) pour survivre à une panne du disque.
set -euo pipefail

cd "$(dirname "$0")/.."
ETIQUETTE="${1:-quotidienne}"
case "$ETIQUETTE" in *[!A-Za-z0-9_-]*|'') echo "Étiquette invalide : $ETIQUETTE" >&2; exit 1 ;; esac
mkdir -p backups
FICHIER="backups/maitrecoif-$(date -u +%Y%m%d-%H%M%S)-${ETIQUETTE}.dump"

# Fichier temporaire supprimé en cas d'échec : jamais de sauvegarde tronquée laissée sur le disque.
trap 'rm -f "$FICHIER.tmp"' EXIT
docker exec maitrecoif-db pg_dump -U maitrecoif -d maitrecoif -Fc --no-owner --no-acl > "$FICHIER.tmp"
if [ ! -s "$FICHIER.tmp" ]; then echo "Sauvegarde vide : abandon." >&2; exit 1; fi
mv "$FICHIER.tmp" "$FICHIER"
echo "Sauvegarde : $FICHIER ($(du -h "$FICHIER" | cut -f1))"

GARDER=10
[ "$ETIQUETTE" = "quotidienne" ] && GARDER=14
ls -1t backups/maitrecoif-*-"$ETIQUETTE".dump 2>/dev/null | tail -n +"$((GARDER + 1))" | xargs -r rm -f
