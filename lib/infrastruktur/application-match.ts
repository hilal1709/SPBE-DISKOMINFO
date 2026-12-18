/** Alias tetap: aplikasi a, infrastruktur i. Server boleh menunjuk fasilitas komputasi. */
const reference = `trim(case i.kind
  when 'cloud' then a.cloud when 'server' then a.server when 'fasilitas' then a.server
  when 'splp' then a.splp when 'jip' then a.jip end)`;

// Nama lama hanya sah jika unik di seluruh periode, termasuk komponen yang belum dipublikasi.
export const applicationMatch = `(i.period_id = a.period_id and (
  i.code = ${reference} or (
    lower(trim(i.name)) = lower(${reference})
    and not exists (
      select 1 from infrastructures other
      where other.period_id = i.period_id and other.id <> i.id
        and (other.kind = i.kind or (i.kind in ('server','fasilitas') and other.kind in ('server','fasilitas')))
        and (other.code = ${reference} or lower(trim(other.name)) = lower(trim(i.name)))
    )
  )
))`;
