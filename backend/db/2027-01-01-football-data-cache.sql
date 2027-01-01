-- Package A: giu BXH / vua pha luoi / lich / ket qua qua cac lan khoi dong lai backend
--
-- Chay MOT lan tren Neon (SQL Editor), TRUOC khi deploy backend moi. Chay lai bao nhieu lan cung duoc (idempotent).
-- Toan bo nam trong MOT giao dich: kiem tra nao hong -> RAISE -> khong co gi bi doi.
-- Chi them mot bang RONG. KHONG doc, KHONG sua bang nao khac (match_fixture, prediction... giu nguyen).
-- Quen chay: app van chay, chi khong luu duoc qua lan khoi dong lai (log "Khong doc duoc football_data_cache").

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
    cols text;
    n    integer;
BEGIN
    IF to_regclass('football_data_cache') IS NULL THEN
        CREATE TABLE football_data_cache (
            cache_key       varchar(80)                 NOT NULL,
            kind            varchar(20)                 NOT NULL,
            payload         text                        NOT NULL,
            payload_version smallint                    NOT NULL,
            fetched_at      timestamp(6) with time zone NOT NULL,
            CONSTRAINT pk_football_data_cache PRIMARY KEY (cache_key),
            -- TEAM, MATCH, H2H: de san cho Package B, Package A chua ghi
            CONSTRAINT ck_football_data_cache_kind
                CHECK (kind IN ('STANDINGS', 'SCORERS', 'UPCOMING', 'RESULTS', 'SYNC', 'TEAM', 'MATCH', 'H2H')),
            CONSTRAINT ck_football_data_cache_key CHECK (cache_key LIKE kind || ':%'),
            CONSTRAINT ck_football_data_cache_version CHECK (payload_version > 0)
        );
    END IF;

    SELECT string_agg(column_name || ':' || data_type || ':' || coalesce(character_maximum_length::text, '') || ':' || is_nullable,
                      ',' ORDER BY column_name) INTO cols
      FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'football_data_cache';
    IF cols IS DISTINCT FROM 'cache_key:character varying:80:NO,fetched_at:timestamp with time zone::NO,'
               'kind:character varying:20:NO,payload:text::NO,payload_version:smallint::NO' THEN
        RAISE EXCEPTION 'football_data_cache co cot khac mong doi: %', cols;
    END IF;

    SELECT count(*) INTO n FROM pg_constraint WHERE conrelid = 'football_data_cache'::regclass AND (
           (contype = 'p' AND pg_get_constraintdef(oid) = 'PRIMARY KEY (cache_key)')
        OR (contype = 'c' AND conname IN ('ck_football_data_cache_kind', 'ck_football_data_cache_key',
                                          'ck_football_data_cache_version')));
    IF n <> 4 THEN
        RAISE EXCEPTION 'football_data_cache thieu khoa chinh hoac CHECK (tim thay % / 4)', n;
    END IF;

    RAISE NOTICE 'football_data_cache: migration OK';
END $$;

COMMIT;

-- Kiem tra sau khi chay (chi doc). Ngay sau migration phai la 0:
-- SELECT count(*) FROM football_data_cache;
-- Vai phut sau khi deploy: moi loai 6 dong (STANDINGS, SCORERS, UPCOMING, RESULTS, SYNC), fetched_at la gio goi nguon:
-- SELECT kind, count(*), min(fetched_at), max(fetched_at) FROM football_data_cache GROUP BY kind ORDER BY kind;

-- QUAY LUI: deploy lai ban backend cu la du - ban cu khong biet bang nay, KHONG can xoa gi.
-- Chi khi muon don han (sau khi ban cu da chay xong), bang chi chua ban sao du lieu cong khai:
-- BEGIN; SET LOCAL lock_timeout = '5s'; DROP TABLE IF EXISTS football_data_cache; COMMIT;
