UPDATE "companies"
SET "contact_email" = 'careers@' || regexp_replace(lower("name"), '[^a-z0-9]', '', 'g') || '.com',
    "whatsapp_number" = '+233 24 000 ' || lpad(((abs(hashtext("name")) % 9000) + 1000)::text, 4, '0')
WHERE "contact_email" IS NULL OR "contact_email" = ''
   OR "whatsapp_number" IS NULL OR "whatsapp_number" = '';
