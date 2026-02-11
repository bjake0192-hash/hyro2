#!/bin/bash

# Use existing owner ID
OWNER_ID="9506ca22-63c4-4bc2-9915-1e7f3f5d2d02"

# Generate SQL with correct owner_id
node generate-sql.js | sed "s/00000000-0000-0000-0000-000000000001/${OWNER_ID}/g" > /tmp/final-listings.sql

# Split into batches of 50
split -l 50 /tmp/final-listings.sql /tmp/batch_

echo "Split SQL into batches"
ls -1 /tmp/batch_* | wc -l
