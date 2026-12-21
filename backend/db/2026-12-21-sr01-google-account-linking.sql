-- SR-01: lien ket tai khoan Google an toan.
-- Chay TAY tren PostgreSQL (Neon) TRUOC khi trien khai backend ban moi. Du an khong dung cong cu migration
-- (Flyway tat, Hibernate ddl-auto=update). Chi THEM cot va chi muc: khong sua, khong gop, khong danh dau tai khoan nao.
-- Chay lai nhieu lan van an toan. Moi phan chay rieng duoc.

-- ===== 1. Kiem tra truoc (chi doc, chi dem, khong in du lieu ca nhan) =====
-- Mong doi lan dau: bang_dung_cho = t, co_has_password = 1, cot_moi_da_co = 0, chi_muc_da_co = f.
SELECT to_regclass('app_user') = to_regclass(current_schema() || '.app_user') AS bang_dung_cho,
       (SELECT count(*) FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'app_user'
          AND column_name = 'has_password' AND data_type = 'boolean') AS co_has_password,
       (SELECT count(*) FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'app_user'
          AND column_name IN ('google_sub', 'email_verified_at')) AS cot_moi_da_co,
       to_regclass('ux_app_user_google_sub') IS NOT NULL AS chi_muc_da_co;

-- Bao nhieu nguoi vao thang nhu cu / phai xac nhan mat khau MOT lan khi bam nut Google.
SELECT count(*) AS tong,
       count(*) FILTER (WHERE has_password IS FALSE) AS chi_dung_google_vao_thang,
       count(*) FILTER (WHERE has_password IS NOT FALSE) AS phai_xac_nhan_mot_lan,
       count(*) FILTER (WHERE role = 'ADMIN' AND has_password IS NOT FALSE) AS admin_phai_xac_nhan
FROM app_user;

-- ===== 2. Migration =====
BEGIN;
SET LOCAL lock_timeout = '5s'; -- khong cho duoc khoa thi dung lai, khong lam nghen app dang chay
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS google_sub varchar(255);
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS email_verified_at timestamp(6) with time zone;
-- PostgreSQL cho phep nhieu dong NULL trong chi muc duy nhat -> tai khoan chua lien ket khong vuong nhau
CREATE UNIQUE INDEX IF NOT EXISTS ux_app_user_google_sub ON app_user (google_sub);

-- IF NOT EXISTS chi nhin TEN: cot sai kieu hay chi muc khong duy nhat van duoc cho qua im lang.
-- Kiem tra lai dinh nghia that; sai thi bao loi va ca giao dich bi hoan tac.
DO $$
BEGIN
  IF (SELECT count(*) FROM pg_attribute
      WHERE attrelid = 'app_user'::regclass AND NOT attisdropped AND NOT attnotnull AND NOT atthasdef
        AND (attname, format_type(atttypid, atttypmod)) IN
            (('google_sub', 'character varying(255)'), ('email_verified_at', 'timestamp(6) with time zone'))) <> 2 THEN
    RAISE EXCEPTION 'SR-01: google_sub / email_verified_at da co nhung sai kieu, NOT NULL hoac co gia tri mac dinh';
  END IF;
  IF NOT EXISTS (
      SELECT 1 FROM pg_index i
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
      WHERE i.indexrelid = to_regclass('ux_app_user_google_sub') AND i.indrelid = 'app_user'::regclass
        AND i.indisunique AND i.indisvalid AND i.indnatts = 1 AND i.indpred IS NULL AND a.attname = 'google_sub') THEN
    RAISE EXCEPTION 'SR-01: chi muc ux_app_user_google_sub da co nhung khong phai chi muc duy nhat tren google_sub';
  END IF;
END $$;
COMMIT;

-- ===== 3. Kiem tra sau (chi doc) =====
-- Mong doi: 2 dong deu cho_phep_trong = t.
SELECT attname AS cot, format_type(atttypid, atttypmod) AS kieu, NOT attnotnull AS cho_phep_trong
FROM pg_attribute
WHERE attrelid = 'app_user'::regclass AND attname IN ('google_sub', 'email_verified_at') AND NOT attisdropped
ORDER BY attname;

-- Mong doi: dung 1 dong, duy_nhat = t, hop_le = t, dinh_nghia la CREATE UNIQUE INDEX ... (google_sub).
SELECT indisunique AS duy_nhat, indisvalid AS hop_le, pg_get_indexdef(indexrelid) AS dinh_nghia
FROM pg_index
WHERE indexrelid = to_regclass('ux_app_user_google_sub');

-- Mong doi ngay sau khi chay: tong khong doi so voi buoc 1, lien_ket = 0, da_xac_minh = 0.
SELECT count(*) AS tong, count(google_sub) AS lien_ket, count(email_verified_at) AS da_xac_minh FROM app_user;

-- ===== Neu co su co =====
-- Uu tien sua tiep (forward-fix). Backend cu van chay duoc voi schema nay nhung mo lai lo hong SR-01, nen chi dung tam.
-- KHONG xoa cot: xoa la mat lien ket Google da co.
