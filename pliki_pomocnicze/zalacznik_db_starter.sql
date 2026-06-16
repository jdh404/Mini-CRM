-- Przykładowy szkielet. Dostosuj nazwy tabel do swojej wersji kolokwium.
CREATE DATABASE IF NOT EXISTS kolokwium_web CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kolokwium_web;

-- Pamiętaj:
-- 1. hasła przechowujemy jako hash, nigdy jawnie;
-- 2. endpointy muszą używać zapytań parametryzowanych;
-- 3. tabele zasobów powinny mieć owner_id, jeśli sprawdzamy własność rekordu.

