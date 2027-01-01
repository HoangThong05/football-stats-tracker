-- Package B: so dem luot goi football-data.org dung chung cho moi ban backend, va quyen chay job nen
--
-- BAT BUOC chay tren Neon (SQL Editor) TRUOC khi deploy backend moi: khong co bang upstream_quota thi backend moi KHONG goi nguon
-- (co y - thieu so dem thi khong duoc goi), trang chi hien du lieu da luu. Chay lai bao nhieu lan cung duoc (idempotent).
-- Toan bo nam trong MOT giao dich: kiem tra nao hong -> RAISE -> khong co gi bi doi. Chi them hai bang nho, KHONG dong bang nao khac.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
    cols text;
    n    integer;
BEGIN
    IF to_regclass('upstream_quota') IS NULL THEN
        CREATE TABLE upstream_quota (
            id            smallint                      NOT NULL,
            calls         timestamp with time zone[]    NOT NULL DEFAULT '{}',
            blocked_until timestamp with time zone      NOT NULL DEFAULT 'epoch',
            CONSTRAINT pk_upstream_quota PRIMARY KEY (id),
            CONSTRAINT ck_upstream_quota_one_row CHECK (id = 1),
            -- Chot cuoi: du code sai thi database cung khong cho qua 10 luot trong cua so
            CONSTRAINT ck_upstream_quota_limit CHECK (cardinality(calls) <= 10)
        );
    END IF;
    INSERT INTO upstream_quota (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

    IF to_regclass('job_lease') IS NULL THEN
        CREATE TABLE job_lease (
            job          varchar(40)              NOT NULL,
            owner        varchar(40)              NOT NULL,
            locked_until timestamp with time zone NOT NULL,
            CONSTRAINT pk_job_lease PRIMARY KEY (job)
        );
    END IF;

    SELECT string_agg(table_name || '.' || column_name || ':' || udt_name || ':' || coalesce(character_maximum_length::text, '') || ':' || is_nullable,
                      ',' ORDER BY table_name, column_name) INTO cols
      FROM information_schema.columns
     WHERE table_schema = current_schema() AND table_name IN ('upstream_quota', 'job_lease');
    IF cols IS DISTINCT FROM 'job_lease.job:varchar:40:NO,job_lease.locked_until:timestamptz::NO,job_lease.owner:varchar:40:NO,'
               'upstream_quota.blocked_until:timestamptz::NO,upstream_quota.calls:_timestamptz::NO,upstream_quota.id:int2::NO' THEN
        RAISE EXCEPTION 'upstream_quota / job_lease co cot khac mong doi: %', cols;
    END IF;

    SELECT count(*) INTO n FROM pg_constraint
     WHERE (conrelid = 'upstream_quota'::regclass AND (pg_get_constraintdef(oid) = 'PRIMARY KEY (id)'
                OR conname IN ('ck_upstream_quota_one_row', 'ck_upstream_quota_limit')))
        OR (conrelid = 'job_lease'::regclass AND pg_get_constraintdef(oid) = 'PRIMARY KEY (job)');
    IF n <> 4 THEN
        RAISE EXCEPTION 'upstream_quota / job_lease thieu khoa chinh hoac CHECK (tim thay % / 4)', n;
    END IF;

    RAISE NOTICE 'upstream_quota + job_lease: migration OK';
END $$;

COMMIT;

-- Kiem tra sau khi chay (chi doc): dung 1 dong, 0 luot.
-- SELECT id, cardinality(calls) AS luot, blocked_until FROM upstream_quota;
-- Xem luc app dang chay:
-- SELECT cardinality(calls) AS luot_gan_day, blocked_until > now() AS dang_ngung FROM upstream_quota;
-- SELECT * FROM job_lease ORDER BY job;

-- QUAY LUI: deploy lai ban backend cu (ede65be) la du - ban cu khong biet hai bang nay, KHONG can xoa gi.
-- Chi khi muon don han (sau khi ban cu da chay xong):
-- BEGIN; SET LOCAL lock_timeout = '5s'; DROP TABLE IF EXISTS upstream_quota, job_lease; COMMIT;
