-- Kolom BPMN lama tetap menyimpan diagram utama (versi baru untuk Upgrade).
-- Versi sebelumnya disimpan terpisah agar perubahan status tidak menghapusnya.
alter table process_businesses
  add column if not exists previous_bpmn_xml text,
  add column if not exists previous_bpmn_svg text,
  add column if not exists previous_bpmn_updated_at timestamptz;
